
import io
import re
import pandas as pd

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.services.gemini_service import generate_outreach_email


app = FastAPI(
    title="Cold Outreach Personaliser",
    description="AI-powered outreach generation API",
    version="1.0.0"
)


class ProspectDetails(BaseModel):
    name: str
    job_title: str
    company: str
    profile_summary: str
    goal: str
    tone: str
    product_description: str
    sender_name: str
    sender_designation: str
    sender_company: str


REQUIRED_COLUMNS = [
    "name",
    "job_title",
    "company",
    "profile_summary",
    "goal",
    "tone",
    "product_description",
    "sender_name",
    "sender_designation",
    "sender_company"
]


@app.get("/")
def home():
    return {
        "message": "Cold Outreach Personaliser API is running!"
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/generate-email")
def generate_email(prospect: ProspectDetails):
    try:
        email = generate_outreach_email(**prospect.model_dump())

        return {
            "success": True,
            "generated_email": email
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def extract_email_sections(response):

    pattern = (
        r"SUBJECT:\s*(.*?)\s*"
        r"EMAIL_BODY:\s*(.*?)\s*"
        r"FOLLOW_UP:\s*(.*)"
    )

    match = re.search(
        pattern,
        response,
        re.DOTALL | re.IGNORECASE
    )

    if not match:
        raise ValueError(
            "AI response does not follow the required format."
        )

    subject, body, follow_up = [
        section.strip() for section in match.groups()
    ]

    if not subject or not body or not follow_up:
        raise ValueError("One or more generated sections are empty.")

    return subject, body, follow_up


@app.post("/generate-batch")
def generate_batch(file: UploadFile = File(...)):

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file."
        )

    try:
        df = pd.read_csv(file.file)

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="The uploaded CSV contains no prospect records."
            )

        missing_columns = [
            column for column in REQUIRED_COLUMNS
            if column not in df.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=400,
                detail=f"Missing columns: {', '.join(missing_columns)}"
            )

        subjects = []
        emails = []
        follow_ups = []
        errors = []

        for _, row in df.iterrows():

            try:
                prospect_data = {}

                for column in REQUIRED_COLUMNS:
                    value = row[column]

                    if pd.isna(value) or not str(value).strip():
                        raise ValueError(
                            f"Missing value in column: {column}"
                        )

                    prospect_data[column] = str(value).strip()

                response = generate_outreach_email(
                    **prospect_data
                )

                subject, body, follow_up = (
                    extract_email_sections(response)
                )

                subjects.append(subject)
                emails.append(body)
                follow_ups.append(follow_up)
                errors.append("")

            except Exception as e:
                subjects.append("")
                emails.append("")
                follow_ups.append("")
                errors.append(str(e))

        df["generated_subject"] = subjects
        df["generated_email"] = emails
        df["follow_up_message"] = follow_ups
        df["generation_error"] = errors

        output = io.StringIO()
        df.to_csv(output, index=False)

        output.seek(0)

        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={
                "Content-Disposition":
                'attachment; filename="generated_outreach_emails.csv"'
            }
        )

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Could not process CSV: {str(e)}"
        )
