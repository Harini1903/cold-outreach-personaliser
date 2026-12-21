import re

from sqlalchemy.orm import Session

from app.database.models import EmailHistory

SECTION_PATTERN = (
    r"SUBJECT:\s*(.*?)\s*"
    r"EMAIL_BODY:\s*(.*?)\s*"
    r"FOLLOW_UP:\s*(.*)"
)


def extract_email_sections(response):
    match = re.search(SECTION_PATTERN, response, re.DOTALL | re.IGNORECASE)

    if not match:
        raise ValueError("AI response does not follow the required format.")

    subject, body, follow_up = [part.strip() for part in match.groups()]

    if not subject or not body or not follow_up:
        raise ValueError("One or more generated email sections are empty.")

    return subject, body, follow_up


def save_email_history(
    db: Session, prospect_data: dict, subject: str, body: str,
    follow_up: str, provider: str, model: str
):
    # Request fields are named after the columns, except the prospect's name
    details = {k: v for k, v in prospect_data.items() if k != "name"}
    history = EmailHistory(
        prospect_name=prospect_data["name"],
        generated_subject=subject,
        generated_email=body,
        follow_up_message=follow_up,
        ai_provider=provider,
        ai_model=model,
        **details
    )

    db.add(history)
    db.commit()
    db.refresh(history)

    return history