from unittest.mock import patch

import pytest

from app.database.models import EmailHistory
from app.services import batch_service, gemini_service
from app.services.email_service import extract_email_sections

REPLY = "SUBJECT:\nHi\n\nEMAIL_BODY:\nHello\n\nFOLLOW_UP:\nChecking in"
RESULT = {"text": REPLY, "provider": "Gemini", "model": "test"}
FIELDS = dict.fromkeys(batch_service.REQUIRED_COLUMNS, "x")


def upload(client, rows):
    header = ",".join(FIELDS)
    text = "\n".join([header, *rows])
    return client.post("/generate-batch", files={"file": ("p.csv", text)})


def test_groq_used_when_gemini_fails():
    with patch.object(gemini_service, "generate_with_gemini",
                      side_effect=ValueError("down")), \
         patch.object(gemini_service, "generate_with_groq", return_value=REPLY):
        result = gemini_service.generate_outreach_email_with_metadata(**FIELDS)
    assert result["provider"] == "Groq"


def test_error_when_both_providers_fail():
    with patch.object(gemini_service, "generate_with_gemini",
                      side_effect=ValueError("down")), \
         patch.object(gemini_service, "generate_with_groq",
                      side_effect=ValueError("down")), \
         pytest.raises(RuntimeError):
        gemini_service.generate_outreach_email_with_metadata(**FIELDS)


def test_badly_formatted_reply_is_rejected():
    with pytest.raises(ValueError):
        extract_email_sections("Here is your email!")


def test_missing_column_returns_400(client):
    response = client.post(
        "/generate-batch", files={"file": ("p.csv", "name\nAsha")}
    )
    assert response.status_code == 400
    assert "Missing CSV columns" in response.json()["detail"]


def test_one_bad_row_does_not_stop_batch(client, db):
    good = ",".join(["x"] * len(FIELDS))
    bad = "," + ",".join(["x"] * (len(FIELDS) - 1))
    with patch.object(batch_service, "generate_outreach_email_with_metadata",
                      return_value=RESULT):
        response = upload(client, [bad, good])
    assert "Missing value in column: name" in response.text
    assert "success" in response.text
    assert db.query(EmailHistory).count() == 1


def test_duplicate_calendar_event_returns_409(client, db):
    record = EmailHistory(
        prospect_name="x", **{k: v for k, v in FIELDS.items() if k != "name"},
        generated_subject="s", generated_email="e", follow_up_message="f",
        ai_provider="p", ai_model="m", calendar_event_id="already-there"
    )
    db.add(record)
    db.commit()
    response = client.post("/calendar/create-event", json={
        "summary": "Follow up", "email_history_id": record.id,
        "startTime": "2030-01-01T10:00:00Z", "endTime": "2030-01-01T10:30:00Z"
    })
    assert response.status_code == 409