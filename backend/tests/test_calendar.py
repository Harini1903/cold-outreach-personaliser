from unittest.mock import AsyncMock, patch

import pytest

from app.database.models import EmailHistory
from app.routes import calendar
from test_app import FIELDS


@pytest.fixture(autouse=True)
def disconnected(monkeypatch):
    monkeypatch.setattr(calendar.calendar_storage, "tokens", None)


@pytest.fixture
def connected(monkeypatch):
    monkeypatch.setattr(calendar.calendar_storage, "tokens", "token")


def event_for(db):
    details = {k: v for k, v in FIELDS.items() if k != "name"}
    record = EmailHistory(
        prospect_name="x", generated_subject="s", generated_email="e",
        follow_up_message="f", ai_provider="p", ai_model="m", **details
    )
    db.add(record)
    db.commit()
    return {
        "summary": "Follow up", "email_history_id": record.id,
        "startTime": "2030-01-01T10:00:00Z",
        "endTime": "2030-01-01T10:30:00Z"
    }


def test_connect_returns_url(client):
    with patch.object(calendar, "create_google_authorization_url",
                      return_value="https://example.com"):
        response = client.get("/calendar/connect")
    assert response.json()["authorization_url"] == "https://example.com"


def test_callback_needs_code_and_state(client):
    assert client.get("/calendar/oauth/callback").status_code == 400


def test_status_when_disconnected(client):
    assert client.get("/calendar/status").json() == {"connected": False}


def test_calendars_need_connection(client):
    assert client.get("/calendar/calendars").status_code == 401


def test_calendars_are_listed(client, connected):
    with patch.object(calendar, "list_google_calendars",
                      AsyncMock(return_value=["primary"])):
        response = client.get("/calendar/calendars")
    assert response.json()["calendars"] == ["primary"]


def test_tools_failure_returns_502(client):
    with patch.object(calendar, "get_google_calendar_tools",
                      AsyncMock(side_effect=RuntimeError)):
        assert client.get("/calendar/tools").status_code == 502


def test_event_for_unknown_email_returns_404(client, db):
    body = {**event_for(db), "email_history_id": 999}
    assert client.post("/calendar/create-event", json=body).status_code == 404


def test_event_is_linked_to_email(client, db, connected):
    created = {"id": "evt1", "htmlLink": "link"}
    with patch.object(calendar, "create_google_calendar_event",
                      AsyncMock(return_value=created)):
        response = client.post("/calendar/create-event", json=event_for(db))
    assert response.status_code == 200
    assert db.query(EmailHistory).one().calendar_event_id == "evt1"


def test_event_without_id_returns_502(client, db, connected):
    with patch.object(calendar, "create_google_calendar_event",
                      AsyncMock(return_value={})):
        response = client.post("/calendar/create-event", json=event_for(db))
    assert response.status_code == 502