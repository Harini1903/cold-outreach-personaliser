from unittest.mock import patch

from app import main
from app.database.models import EmailHistory
from test_app import FIELDS, RESULT


def test_health(client):
    assert client.get("/health").json() == {"status": "healthy"}


def test_single_email_is_generated_and_saved(client, db):
    with patch.object(main, "generate_outreach_email_with_metadata",
                      return_value=RESULT):
        response = client.post("/generate-email", json=FIELDS)
    assert response.status_code == 200
    saved = db.query(EmailHistory).one()
    assert saved.follow_up_message == "Checking in"


def test_single_email_rejects_missing_fields(client):
    assert client.post("/generate-email", json={}).status_code == 422


def test_single_email_hides_provider_error(client, db):
    with patch.object(main, "generate_outreach_email_with_metadata",
                      side_effect=RuntimeError("secret detail")):
        response = client.post("/generate-email", json=FIELDS)
    assert response.status_code == 500
    assert "secret detail" not in response.text
    assert db.query(EmailHistory).count() == 0


def test_batch_rejects_non_csv(client):
    response = client.post("/generate-batch", files={"file": ("a.txt", "x")})
    assert response.status_code == 400


def test_batch_rejects_empty_file(client):
    response = client.post("/generate-batch", files={"file": ("a.csv", "")})
    assert response.status_code == 400


def test_history_is_newest_first_and_paginated(client):
    with patch.object(main, "generate_outreach_email_with_metadata",
                      return_value=RESULT):
        for name in ["first", "second"]:
            client.post("/generate-email", json={**FIELDS, "name": name})
    history = client.get("/history?limit=1").json()["history"]
    assert [item["prospect_name"] for item in history] == ["second"]


def test_history_rejects_bad_limit(client):
    assert client.get("/history?limit=101").status_code == 400