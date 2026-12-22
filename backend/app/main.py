import logging
from app.auth import get_current_user
from fastapi import FastAPI, HTTPException, UploadFile, File, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database.connection import engine, Base, get_db
from app.database.models import EmailHistory
from app.routes.calendar import router as calendar_router
from app.services.batch_service import generate_batch_csv, read_prospects
from app.services.email_service import extract_email_sections, save_email_history
from app.services.gemini_service import generate_outreach_email_with_metadata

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


# Home endpoint
@app.get("/")
def home():
    return {"message": "Cold Outreach Personaliser API is running!"}


# Health check endpoint
@app.get("/health")
def health_check():
    return {"status": "healthy"}


# Single email generation endpoint
@app.post("/generate-email", dependencies=[Depends(get_current_user)])
def generate_email(
    prospect: ProspectDetails,
    db: Session = Depends(get_db)
):
    try:
        prospect_data = prospect.model_dump()

        # Generate email and capture actual AI provider
        result = generate_outreach_email_with_metadata(**prospect_data)
        subject, body, follow_up = extract_email_sections(result["text"])

        # Save generated email in the database
        history = save_email_history(
            db, prospect_data, subject, body, follow_up,
            result["provider"], result["model"]
        )
        logger.info("Email saved to history with ID %s", history.id)

        return {
            "success": True,
            "history_id": history.id,
            "generated_email": result["text"],
            "provider": result["provider"],
            "model": result["model"]
        }

    except Exception:
        db.rollback()
        logger.exception("Single email generation failed")
        raise HTTPException(
            status_code=500,
            detail="Email generation or history saving failed. Please try again."
        )


# Batch CSV email generation endpoint
@app.post("/generate-batch", dependencies=[Depends(get_current_user)])
def generate_batch(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file.")

    try:
        df = read_prospects(file.file.read())
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

    return StreamingResponse(
        iter([generate_batch_csv(db, df)]),
        media_type="text/csv",
        headers={
            "Content-Disposition":
            'attachment; filename="generated_outreach_emails.csv"'
        }
    )


# Retrieve email generation history
@app.get("/history", dependencies=[Depends(get_current_user)])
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