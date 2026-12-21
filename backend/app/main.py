
import io
import re
import logging
import pandas as pd
from fastapi.middleware.cors import CORSMiddleware

from fastapi import FastAPI, HTTPException, UploadFile, File, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from pydantic import BaseModel

from app.services.gemini_service import generate_outreach_email_with_metadata
from app.database.connection import engine, Base, get_db
from app.database.models import EmailHistory

from app.routes.calendar import router as calendar_router

# Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# FastAPI application
app = FastAPI(
    title="Cold Outreach Personaliser",
    description="AI-powered outreach generation API",
    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://cold-outreach-personaliser.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(calendar_router)
# Ensure database tables exist
@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    logger.info("PostgreSQL database connected successfully")



# Single prospect request model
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


# Required CSV columns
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


# Home endpoint
@app.get("/")
def home():
    return {
        "message": "Cold Outreach Personaliser API is running!"
    }


# Health check endpoint
@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


# Save generated email to SQLite
def save_email_history(
    db: Session,
    prospect_data: dict,
    subject: str,
    body: str,
    follow_up: str,
    provider: str,
    model: str
):
    history = EmailHistory(
        prospect_name=prospect_data["name"],
        job_title=prospect_data["job_title"],
        company=prospect_data["company"],
        profile_summary=prospect_data["profile_summary"],
        goal=prospect_data["goal"],
        tone=prospect_data["tone"],
        product_description=prospect_data["product_description"],
        sender_name=prospect_data["sender_name"],
        sender_designation=prospect_data["sender_designation"],
        sender_company=prospect_data["sender_company"],
        generated_subject=subject,
        generated_email=body,
        follow_up_message=follow_up,
        ai_provider=provider,
        ai_model=model
    )

    db.add(history)
    db.commit()
    db.refresh(history)

    return history


# Extract subject, email body and follow-up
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
        raise ValueError(
            "One or more generated email sections are empty."
        )

    return subject, body, follow_up


# Single email generation endpoint
@app.post("/generate-email")
def generate_email(
    prospect: ProspectDetails,
    db: Session = Depends(get_db)
):

    try:
        prospect_data = prospect.model_dump()

        # Generate email and capture actual AI provider
        result = generate_outreach_email_with_metadata(
            **prospect_data
        )

        subject, body, follow_up = extract_email_sections(
            result["text"]
        )

        # Save generated email in SQLite
        history = save_email_history(
            db=db,
            prospect_data=prospect_data,
            subject=subject,
            body=body,
            follow_up=follow_up,
            provider=result["provider"],
            model=result["model"]
        )

        logger.info(
            "Email saved to history with ID %s",
            history.id
        )

        return {
            "success": True,
            "history_id": history.id,
            "generated_email": result["text"],
            "provider": result["provider"],
            "model": result["model"]
        }

    except Exception as e:
        db.rollback()

        logger.exception("Single email generation failed")

        raise HTTPException(
            status_code=500,
            detail="Email generation or history saving failed. Please try again."
        )


# Batch CSV email generation endpoint
@app.post("/generate-batch")
async def generate_batch(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a CSV file."
        )

    try:
        contents = await file.read()

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="Uploaded CSV file is empty."
            )

        df = pd.read_csv(io.BytesIO(contents))

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="The CSV contains no prospect records."
            )

        missing_columns = [
            column for column in REQUIRED_COLUMNS
            if column not in df.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=400,
                detail=f"Missing CSV columns: {', '.join(missing_columns)}"
            )

        subjects = []
        emails = []
        follow_ups = []

        for index, row in df.iterrows():

            try:
                prospect_data = {}

                for column in REQUIRED_COLUMNS:
                    value = row[column]

                    if pd.isna(value) or not str(value).strip():
                        raise ValueError(
                            f"Missing value in column: {column}"
                        )

                    prospect_data[column] = str(value).strip()

                # Generate email with provider metadata
                result = generate_outreach_email_with_metadata(
                    **prospect_data
                )

                subject, body, follow_up = extract_email_sections(
                    result["text"]
                )

                
                history = save_email_history(
                    db=db,
                    prospect_data=prospect_data,
                    subject=subject,
                    body=body,
                    follow_up=follow_up,
                    provider=result["provider"],
                    model=result["model"]
                )

                subjects.append(subject)
                emails.append(body)
                follow_ups.append(follow_up)

                logger.info(
                    "Batch email saved. Row: %s, History ID: %s, Provider: %s",
                    index + 1,
                    history.id,
                    result["provider"]
                )

            except Exception as e:
                db.rollback()

                logger.error(
                    "Email generation or saving failed for row %s: %s",
                    index + 1,
                    e
                )

                subjects.append("")
                emails.append("")
                follow_ups.append("")

        # Add generated columns to original CSV
        df["generated_subject"] = subjects
        df["generated_email"] = emails
        df["follow_up_message"] = follow_ups

        output = io.StringIO()

        df.to_csv(
            output,
            index=False
        )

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
        db.rollback()

        logger.exception("Batch CSV processing failed")

        raise HTTPException(
            status_code=400,
            detail=f"Could not process CSV: {str(e)}"
        )


# Retrieve email generation history

@app.get("/history")
def get_email_history(
    skip: int = 0,
    limit: int = 20,
    db: Session = Depends(get_db)
):

    if skip < 0 or limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="Invalid pagination values. Limit must be between 1 and 100."
        )

    history_records = (
        db.query(EmailHistory)
        .order_by(EmailHistory.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    return {
        "success": True,
        "count": len(history_records),
        "history": [
            {
                "id": item.id,
                "prospect_name": item.prospect_name,
                "job_title": item.job_title,
                "company": item.company,
                "goal": item.goal,
                "tone": item.tone,
                "generated_subject": item.generated_subject,
                "generated_email": item.generated_email,
                "follow_up_message": item.follow_up_message,
                "ai_provider": item.ai_provider,
                "ai_model": item.ai_model,
                "created_at": item.created_at,
                "calendar_event_id": item.calendar_event_id,
                "calendar_event_link": item.calendar_event_link,
                "follow_up_scheduled_at": item.follow_up_scheduled_at
            }
            for item in history_records
        ]
    }
