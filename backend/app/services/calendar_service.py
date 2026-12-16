import base64
import hashlib
import secrets
import time
from urllib.parse import urlencode
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client
import httpx

from app.config import (
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI,
    GOOGLE_AUTH_URL,
    GOOGLE_TOKEN_URL,
    CALENDAR_MCP_URL,
    GOOGLE_CALENDAR_SCOPES,
)
import json
from pathlib import Path

from pydantic import AnyUrl

from mcp.client.auth import TokenStorage
from mcp.shared.auth import (
    OAuthClientInformationFull,
    OAuthToken,
)

from app.config import (
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI,
)


TOKEN_FILE = Path(__file__).resolve().parents[2] / "calendar_tokens.json"


class CalendarTokenStorage(TokenStorage):

    def __init__(self):
        self.tokens = None
        self.client_info = None
        self.expires_at = None
        self._load()

        # Reuse the existing Google OAuth client.
        if self.client_info is None:
            if not GOOGLE_CLIENT_ID or not GOOGLE_CLIENT_SECRET:
                raise ValueError("Google OAuth credentials are missing.")

            if not GOOGLE_REDIRECT_URI:
                raise ValueError("Google redirect URI is missing.")

            self.client_info = OAuthClientInformationFull(
                client_id=GOOGLE_CLIENT_ID,
                client_secret=GOOGLE_CLIENT_SECRET,
                client_name="Cold Outreach Personaliser",
                redirect_uris=[AnyUrl(GOOGLE_REDIRECT_URI)],
                grant_types=["authorization_code", "refresh_token"],
                response_types=["code"],
                token_endpoint_auth_method="client_secret_post",
                application_type="web",
                scope=(
                    "https://www.googleapis.com/auth/calendar.calendarlist.readonly "
                    "https://www.googleapis.com/auth/calendar.events.freebusy "
                    "https://www.googleapis.com/auth/calendar.events.readonly "
                    "https://www.googleapis.com/auth/calendar.events "
                    "offline_access"
                ),
            )

            self._save()

    def _load(self):
        if not TOKEN_FILE.exists():
            return

        try:
            data = json.loads(
                TOKEN_FILE.read_text(encoding="utf-8")
            )

            if data.get("tokens"):
                self.tokens = OAuthToken.model_validate(
                    data["tokens"]
                )

            if data.get("client_info"):
                self.client_info = (
                    OAuthClientInformationFull.model_validate(
                        data["client_info"]
                    )
        
                )
            self.expires_at = data.get("expires_at")

        except (ValueError, OSError) as error:
            raise RuntimeError(
                "Could not load Calendar OAuth credentials."
            ) from error

    def _save(self):
        data = {
            "tokens": (
                self.tokens.model_dump(mode="json")
                if self.tokens else None
            ),
            "client_info": (
                self.client_info.model_dump(mode="json")
                if self.client_info else None
            ),
            "expires_at": self.expires_at,
        }

        TOKEN_FILE.write_text(
            json.dumps(data, indent=2),
            encoding="utf-8",
        )

    async def get_tokens(self) -> OAuthToken | None:
        return self.tokens

    async def set_tokens(self, tokens: OAuthToken) -> None:
        self.tokens = tokens
        self._save()

    async def get_client_info(self) -> OAuthClientInformationFull | None:
        return self.client_info

    async def set_client_info(
        self,
        client_info: OAuthClientInformationFull,
    ) -> None:
        self.client_info = client_info
        self._save()

# Temporary authorization state for the local development server
pending_authorizations = {}


def create_google_authorization_url():
    """Generate Google's OAuth authorization URL with PKCE."""

    state = secrets.token_urlsafe(32)
    code_verifier = secrets.token_urlsafe(64)

    code_challenge = base64.urlsafe_b64encode(
        hashlib.sha256(code_verifier.encode()).digest()
    ).decode().rstrip("=")

    pending_authorizations[state] = {
        "code_verifier": code_verifier,
        "created_at": time.time(),
    }

    params = {
        "client_id": GOOGLE_CLIENT_ID,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "response_type": "code",
        "scope": " ".join(GOOGLE_CALENDAR_SCOPES),
        "access_type": "offline",
        "prompt": "consent",
        "state": state,
        "code_challenge": code_challenge,
        "code_challenge_method": "S256",
    }

    return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"


async def exchange_google_code(code: str, state: str, storage):
    """Exchange Google's authorization code for OAuth tokens."""

    authorization = pending_authorizations.pop(state, None)

    if not authorization:
        raise ValueError("Invalid or expired OAuth state.")

    if time.time() - authorization["created_at"] > 600:
        raise ValueError("OAuth authorization request expired.")

    payload = {
        "code": code,
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "redirect_uri": GOOGLE_REDIRECT_URI,
        "grant_type": "authorization_code",
        "code_verifier": authorization["code_verifier"],
    }

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            GOOGLE_TOKEN_URL,
            data=payload,
            headers={"Accept": "application/json"},
        )

    response.raise_for_status()
    token_data = response.json()

    old_refresh_token = (
        storage.tokens.refresh_token if storage.tokens else None
    )

    token_data["refresh_token"] = (
        token_data.get("refresh_token") or old_refresh_token
    )

    storage.tokens = OAuthToken.model_validate(token_data)
    storage.expires_at = time.time() + token_data.get("expires_in", 3600)
    storage._save()

    return storage.tokens

async def refresh_google_access_token(storage):
    """Refresh the Google access token using the saved refresh token."""

    if not storage.tokens or not storage.tokens.refresh_token:
        raise ValueError("Google refresh token is missing. Reconnect Calendar.")

    payload = {
        "client_id": GOOGLE_CLIENT_ID,
        "client_secret": GOOGLE_CLIENT_SECRET,
        "refresh_token": storage.tokens.refresh_token,
        "grant_type": "refresh_token",
    }

    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            GOOGLE_TOKEN_URL,
            data=payload,
            headers={"Accept": "application/json"},
        )

    response.raise_for_status()
    token_data = response.json()

    token_data["refresh_token"] = storage.tokens.refresh_token

    storage.tokens = OAuthToken.model_validate(token_data)
    storage.expires_at = time.time() + token_data.get("expires_in", 3600)
    storage._save()

    return storage.tokens.access_token


async def get_valid_access_token(storage):
    """Return a valid access token, refreshing it when necessary."""

    if not storage.tokens:
        raise ValueError("Google Calendar is not connected.")

    if (
        storage.expires_at is None
        or storage.expires_at <= time.time() + 60
    ):
        return await refresh_google_access_token(storage)

    return storage.tokens.access_token

async def list_google_calendars(storage):
    """Fetch calendars through Google's MCP server."""

    access_token = await get_valid_access_token(storage)

    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    async with httpx.AsyncClient(
        headers=headers,
        timeout=30
    ) as http_client:

        async with streamable_http_client(
            CALENDAR_MCP_URL,
            http_client=http_client
        ) as (read_stream, write_stream):

            async with ClientSession(
                read_stream,
                write_stream
            ) as session:

                await session.initialize()

                result = await session.call_tool(
                    "list_calendars",
                    {}
                )

                if result.is_error:
                    raise RuntimeError(
                        "Google Calendar MCP list_calendars failed."
                    )

                return result.model_dump(mode="json")
async def get_google_calendar_tools(storage):
    access_token = await get_valid_access_token(storage)

    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    async with httpx.AsyncClient(
        headers=headers,
        timeout=30
    ) as http_client:

        async with streamable_http_client(
            CALENDAR_MCP_URL,
            http_client=http_client
        ) as (read_stream, write_stream):

            async with ClientSession(
                read_stream,
                write_stream
            ) as session:

                await session.initialize()

                result = await session.list_tools()

                return [
                    {
                        "name": tool.name,
                        "description": tool.description,
                        "input_schema": tool.input_schema
                    }
                    for tool in result.tools
                ]
async def create_google_calendar_event(storage, event_data):
    access_token = await get_valid_access_token(storage)

    headers = {
        "Authorization": f"Bearer {access_token}"
    }

    async with httpx.AsyncClient(
        headers=headers,
        timeout=30
    ) as http_client:

        async with streamable_http_client(
            CALENDAR_MCP_URL,
            http_client=http_client
        ) as (read_stream, write_stream):

            async with ClientSession(
                read_stream,
                write_stream
            ) as session:

                await session.initialize()

                result = await session.call_tool(
                    "create_event",
                    arguments=event_data
                )

                if result.is_error:
                    raise Exception(
                        f"Calendar event creation failed: {result.content}"
                    )

                return (
                    result.structured_content
                    if result.structured_content
                    else result.model_dump(mode="json")
                )