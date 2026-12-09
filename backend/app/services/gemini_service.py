
import os
from google import genai
from dotenv import load_dotenv

load_dotenv()

api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    raise ValueError("GEMINI_API_KEY is missing from .env")

client = genai.Client(api_key=api_key)


def generate_outreach_email(
    name,
    job_title,
    company,
    profile_summary,
    goal,
    tone
):
    prompt = f"""
    You are a professional B2B outreach email writer.

    Create a personalized outreach email using these details:

    Prospect Name: {name}
    Job Title: {job_title}
    Company: {company}
    Profile Information: {profile_summary}
    Outreach Goal: {goal}
    Email Tone: {tone}

    Generate:
    1. Email Subject
    2. Personalized Email Body
    3. Follow-up Message

    Make the email natural, concise and relevant.
    Avoid generic introductions.
    Do not invent facts about the prospect.
    """

    response = client.models.generate_content(
        model="gemini-3.5-flash",
        contents=prompt
    )

    return response.text
