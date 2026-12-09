
from fastapi import FastAPI

app = FastAPI(
    title="Cold Outreach Personaliser",
    description="AI-powered outreach generation API",
    version="1.0.0"
)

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
