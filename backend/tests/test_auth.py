import io
import urllib.error
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app import auth
from app.main import app

HEADERS = {"Authorization": "Bearer test-token"}
PROTECTED = [
    ("post", "/generate-email"),
    ("post", "/generate-batch"),
    ("get", "/history"),
    ("get", "/calendar/connect"),
    ("get", "/calendar/status"),
    ("get", "/calendar/calendars"),
    ("get", "/calendar/tools"),
    ("post", "/calendar/create-event"),
]


@pytest.fixture
def anon():
    """Client that goes through the real authentication check."""
    app.dependency_overrides.clear()
    return TestClient(app)


@pytest.mark.parametrize("method,path", PROTECTED)
def test_route_rejects_request_without_token(anon, method, path):
    response = anon.request(method, path)
    assert response.status_code in (401, 403)


def test_valid_token_is_accepted(anon):
    reply = io.BytesIO(b'{"id": "user-1"}')
    with patch.object(auth.urllib.request, "urlopen", return_value=reply) as call:
        response = anon.get("/calendar/status", headers=HEADERS)
    assert response.status_code == 200
    sent = call.call_args.args[0]
    assert sent.get_header("Authorization") == "Bearer test-token"


def test_invalid_token_returns_401(anon):
    error = urllib.error.HTTPError("url", 401, "Unauthorized", {}, None)
    with patch.object(auth.urllib.request, "urlopen", side_effect=error):
        response = anon.get("/calendar/status", headers=HEADERS)
    assert response.status_code == 401


@pytest.mark.parametrize("error", [urllib.error.URLError("down"), TimeoutError()])
def test_auth_service_failure_returns_503(anon, error):
    with patch.object(auth.urllib.request, "urlopen", side_effect=error):
        response = anon.get("/calendar/status", headers=HEADERS)
    assert response.status_code == 503


def test_oauth_callback_stays_public(anon):
    assert anon.get("/calendar/oauth/callback").status_code == 400