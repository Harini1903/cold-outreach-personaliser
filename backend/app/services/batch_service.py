import io
import logging

import pandas as pd

from app.services.email_service import extract_email_sections, save_email_history
from app.services.gemini_service import generate_outreach_email_with_metadata

logger = logging.getLogger(__name__)

REQUIRED_COLUMNS = [
    "name", "job_title", "company", "profile_summary", "goal", "tone",
    "product_description", "sender_name", "sender_designation",
    "sender_company"
]
OUTPUT_COLUMNS = [
    "generated_subject", "generated_email", "follow_up_message",
    "status", "error"
]


def read_prospects(contents: bytes) -> pd.DataFrame:
    """Parse the upload. Raises ValueError with a message safe to show."""
    if not contents:
        raise ValueError("Uploaded CSV file is empty.")

    try:
        df = pd.read_csv(io.BytesIO(contents))
    except (pd.errors.ParserError, pd.errors.EmptyDataError, UnicodeDecodeError):
        raise ValueError("Could not read the CSV file.")

    if df.empty:
        raise ValueError("The CSV contains no prospect records.")

    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        raise ValueError(f"Missing CSV columns: {', '.join(missing)}")

    return df


def clean_row(row) -> dict:
    data = {}
    for column in REQUIRED_COLUMNS:
        value = row[column]
        if pd.isna(value) or not str(value).strip():
            raise ValueError(f"Missing value in column: {column}")
        data[column] = str(value).strip()
    return data


def process_row(db, row) -> list:
    """Return one value for each of OUTPUT_COLUMNS."""
    try:
        data = clean_row(row)
        result = generate_outreach_email_with_metadata(**data)
        sections = extract_email_sections(result["text"])
        save_email_history(
            db, data, *sections, result["provider"], result["model"]
        )
        return [*sections, "success", ""]
    except ValueError as error:
        db.rollback()
        logger.warning("Batch row rejected: %s", error)
        return ["", "", "", "failed", str(error)]
    except Exception:
        db.rollback()
        logger.exception("Batch row failed")
        return ["", "", "", "failed", "Generation or saving failed."]


def generate_batch_csv(db, df: pd.DataFrame) -> str:
    results = [process_row(db, row) for _, row in df.iterrows()]

    for position, column in enumerate(OUTPUT_COLUMNS):
        df[column] = [result[position] for result in results]

    return df.to_csv(index=False)