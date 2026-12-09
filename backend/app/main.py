
from fastapi import FastAPI, HTTPException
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



@app.get("/")
def home():
    return {
        "message": "Cold Outreach Personaliser API is running!"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


@app.post("/generate-email")
def generate_email(prospect: ProspectDetails):

    try:
        
        email = generate_outreach_email(
            name=prospect.name,
            job_title=prospect.job_title,
            company=prospect.company,
            profile_summary=prospect.profile_summary,
            goal=prospect.goal,
            tone=prospect.tone,
            product_description=prospect.product_description,
            sender_name=prospect.sender_name,
            sender_designation=prospect.sender_designation,
            sender_company=prospect.sender_company
        )


        return {
            "success": True,
            "generated_email": email
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
