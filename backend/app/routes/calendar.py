
import time

from pydantic import BaseModel
from fastapi import APIRouter, HTTPException

from app.services.calendar_service import (
    CalendarTokenStorage,
    create_google_authorization_url,
    exchange_google_code,
    list_google_calendars,
    get_google_calendar_tools,
)
from app.services.calendar_service import (
    CalendarTokenStorage,
    create_google_authorization_url,
    exchange_google_code,
    list_google_calendars,
    get_google_calendar_tools,
    create_google_calendar_event,
)
router = APIRouter(prefix="/calendar", tags=["Google Calendar"])

calendar_storage = CalendarTokenStorage()

class CalendarEventRequest(BaseModel):
    summary: str
    startTime: str
    endTime: str
    description: str = ""
@router.get("/connect")
async def connect_calendar():
    try:
        authorization_url = create_google_authorization_url()

        return {
            "message": "Open this URL to connect Google Calendar.",
            "authorization_url": authorization_url,
        }

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Could not start Google Calendar authorization.",
        )


@router.get("/oauth/callback")
async def calendar_oauth_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
):
    if error:
        raise HTTPException(
            status_code=400,
            detail=f"Google authorization failed: {error}",
        )

    if not code or not state:
        raise HTTPException(
            status_code=400,
            detail="Authorization code or state is missing.",
        )

    try:
        await exchange_google_code(
            code,
            state,
            calendar_storage,
        )

        return {
            "message": "Google Calendar connected successfully!",
            "connected": True,
        }

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Google Calendar authorization failed. Please try again.",
        )


@router.get("/status")
async def calendar_status():
    tokens = calendar_storage.tokens

    if not tokens:
        return {"connected": False}

    return {
        "connected": True,
        "token_valid": (
            calendar_storage.expires_at is not None
            and calendar_storage.expires_at > time.time()
        ),
    }
@router.get("/calendars")
async def get_calendars():
    try:
        if not calendar_storage.tokens:
            raise HTTPException(
                status_code=401,
                detail="Google Calendar is not connected."
            )

        calendars = await list_google_calendars(calendar_storage)

        return {
            "success": True,
            "calendars": calendars
        }

    except Exception as error:
        import logging
        logging.exception("Google Calendar MCP error")

        raise HTTPException(
            status_code=502,
            detail=f"Calendar MCP error: {str(error)}"
        )
@router.get("/tools")
async def get_calendar_tools():
    try:
        tools = await get_google_calendar_tools(calendar_storage)

        return {
            "success": True,
            "tools": tools
        }

    except Exception:
        import logging
        logging.exception("Could not retrieve Calendar MCP tools")

        raise HTTPException(
            status_code=502,
            detail="Could not retrieve Calendar MCP tools."
        )
@router.post("/create-event")
async def create_calendar_event(request: CalendarEventRequest):
    try:
        event_data = request.model_dump()

        result = await create_google_calendar_event(
            calendar_storage,
            event_data
        )

        return {
            "success": True,
            "message": "Follow-up reminder created successfully",
            "event": result
        }

    except Exception:
        import logging
        logging.exception("Could not create Calendar event")

        raise HTTPException(
            status_code=502,
            detail="Could not create Google Calendar event."
        )