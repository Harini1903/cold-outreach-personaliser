import logging
import time
from datetime import datetime
from app.auth import get_current_user
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.database.models import EmailHistory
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
    email_history_id: int
    startTime: str
    endTime: str
    description: str = ""


@router.get("/connect", dependencies=[Depends(get_current_user)])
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
        raise HTTPException(400, f"Google authorization failed: {error}")

    if not code or not state:
        raise HTTPException(400, "Authorization code or state is missing.")

    try:
        await exchange_google_code(code, state, calendar_storage)

        return {
            "message": "Google Calendar connected successfully!",
            "connected": True,
        }

    except Exception:
        raise HTTPException(
            400, "Google Calendar authorization failed. Please try again."
        )


@router.get("/status", dependencies=[Depends(get_current_user)])
async def calendar_status():
    if not calendar_storage.tokens:
        return {"connected": False}

    return {
        "connected": True,
        "token_valid": (
            calendar_storage.expires_at is not None
            and calendar_storage.expires_at > time.time()
        ),
    }


@router.get("/calendars", dependencies=[Depends(get_current_user)])
async def get_calendars():
    try:
        if not calendar_storage.tokens:
            raise HTTPException(401, "Google Calendar is not connected.")

        calendars = await list_google_calendars(calendar_storage)

        return {"success": True, "calendars": calendars}

    except HTTPException:
        raise

    except Exception:
        logging.exception("Google Calendar MCP error")
        raise HTTPException(502, "Could not retrieve Google calendars.")


@router.get("/tools", dependencies=[Depends(get_current_user)])
async def get_calendar_tools():
    try:
        tools = await get_google_calendar_tools(calendar_storage)

        return {"success": True, "tools": tools}

    except Exception:
        logging.exception("Could not retrieve Calendar MCP tools")
        raise HTTPException(502, "Could not retrieve Calendar MCP tools.")


def find_schedulable_email(db: Session, history_id: int) -> EmailHistory:
    history = db.query(EmailHistory).filter(
        EmailHistory.id == history_id
    ).first()

    if not history:
        raise HTTPException(404, "Email history record not found.")

    # Prevent duplicate follow-up events
    if history.calendar_event_id:
        raise HTTPException(
            409, "A follow-up event is already scheduled for this email."
        )

    return history


def link_event(db: Session, history: EmailHistory, event: dict):
    if not event.get("id"):
        raise ValueError("Calendar did not return an event ID.")

    history.calendar_event_id = event["id"]
    history.calendar_event_link = event.get("htmlLink")

    start = event.get("start", {}).get("dateTime")
    if start:
        history.follow_up_scheduled_at = datetime.fromisoformat(
            start.replace("Z", "+00:00")
        )

    db.commit()
    db.refresh(history)


def event_response(history: EmailHistory, event: dict) -> dict:
    return {
        "success": True,
        "message": "Follow-up scheduled and linked to email history.",
        "history_id": history.id,
        "event_id": history.calendar_event_id,
        "event_link": history.calendar_event_link,
        "follow_up_scheduled_at": history.follow_up_scheduled_at,
        "event": event
    }


@router.post("/create-event", dependencies=[Depends(get_current_user)])
async def create_calendar_event(
    request: CalendarEventRequest,
    db: Session = Depends(get_db)
):
    try:
        history = find_schedulable_email(db, request.email_history_id)

        if not calendar_storage.tokens:
            raise HTTPException(401, "Google Calendar is not connected.")

        event = await create_google_calendar_event(
            calendar_storage,
            request.model_dump(exclude={"email_history_id"})
        )
        link_event(db, history, event)
        return event_response(history, event)

    except HTTPException:
        raise

    except Exception:
        db.rollback()
        logging.exception("Could not create or save Calendar event")
        raise HTTPException(
            502, "Could not create and link Google Calendar event."
        )