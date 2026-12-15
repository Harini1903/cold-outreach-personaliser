
import os
import time
import logging

from google import genai
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Provider configuration
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv(
    "GEMINI_PRIMARY_MODEL",
    "gemini-3.5-flash-lite"
)

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv(
    "GROQ_MODEL",
    "openai/gpt-oss-20b"
)

# Retry configuration
RETRY_DELAYS = [1, 4]
RETRYABLE_STATUS_CODES = [429, 500, 502, 503, 504]


def get_status_code(error):
    code = getattr(error, "status_code", None)

    if code is None:
        code = getattr(error, "code", None)

    if code is None:
        response = getattr(error, "response", None)
        code = getattr(response, "status_code", None)

    try:
        return int(code)
    except (TypeError, ValueError):
        return None


def is_retryable(error):
    status_code = get_status_code(error)

    if status_code in RETRYABLE_STATUS_CODES:
        return True

    error_name = type(error).__name__.lower()

    return any(
        keyword in error_name
        for keyword in ["timeout", "connection", "transport"]
    )


def build_prompt(
    name,
    job_title,
    company,
    profile_summary,
    goal,
    tone,
    product_description,
    sender_name,
    sender_designation,
    sender_company
):
    return f"""
You are a professional B2B outreach email writer.

Create a personalized outreach email using these details:

Prospect Name: {name}
Job Title: {job_title}
Company: {company}
Profile Information: {profile_summary}
Outreach Goal: {goal}
Email Tone: {tone}
Product/Service: {product_description}

Sender Name: {sender_name}
Sender Designation: {sender_designation}
Sender Company: {sender_company}

Return your response in EXACTLY this format:

SUBJECT:
Write the email subject here.

EMAIL_BODY:
Write the complete personalized email body here.

FOLLOW_UP:
Write the follow-up message here.

Rules:
- Make the email natural, concise and relevant.
- Avoid generic introductions.
- Do not invent facts about the prospect.
- Use the actual sender and product details provided.
- Never use placeholders such as [Your Name].
- Do not invent product features or company information.
- Do not add text outside these three sections.
"""


def generate_with_gemini(prompt):
    if not GEMINI_API_KEY:
        raise ValueError("GEMINI_API_KEY is missing from .env")

    client = genai.Client(api_key=GEMINI_API_KEY)

    for attempt in range(len(RETRY_DELAYS) + 1):
        try:
            logger.info("Trying Gemini: attempt %s", attempt + 1)

            response = client.models.generate_content(
                model=GEMINI_MODEL,
                contents=prompt
            )

            if not response.text or not response.text.strip():
                raise ValueError("Gemini returned an empty response.")

            logger.info("Email generated successfully using Gemini")
            return response.text.strip()

        except Exception as error:
            logger.warning(
                "Gemini attempt %s failed: %s",
                attempt + 1,
                error
            )

            if not is_retryable(error):
                raise

            if attempt == len(RETRY_DELAYS):
                raise

            delay = RETRY_DELAYS[attempt]

            logger.info("Retrying Gemini in %s seconds", delay)
            time.sleep(delay)


def generate_with_groq(prompt):
    if not GROQ_API_KEY:
        raise ValueError("GROQ_API_KEY is missing from .env")

    client = Groq(
        api_key=GROQ_API_KEY,
        max_retries=0
    )

    logger.info("Switching to Groq fallback")

    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a professional B2B outreach email writer. "
                    "Follow the required output format exactly. "
                    "Do not invent facts or use placeholders."
                )
            },
            {
                "role": "user",
                "content": prompt
            }
        ],
        temperature=0.7
    )

    generated_text = response.choices[0].message.content

    if not generated_text or not generated_text.strip():
        raise ValueError("Groq returned an empty response.")

    logger.info("Email generated successfully using Groq")
    return generated_text.strip()



def generate_outreach_email_with_metadata(
    name,
    job_title,
    company,
    profile_summary,
    goal,
    tone,
    product_description,
    sender_name,
    sender_designation,
    sender_company
):
    prompt = build_prompt(
        name,
        job_title,
        company,
        profile_summary,
        goal,
        tone,
        product_description,
        sender_name,
        sender_designation,
        sender_company
    )

    gemini_error_message = "Gemini failed."

    try:
        generated_text = generate_with_gemini(prompt)

        return {
            "text": generated_text,
            "provider": "Gemini",
            "model": GEMINI_MODEL
        }

    except Exception as error:
        gemini_error_message = str(error)

        logger.error(
            "Gemini failed. Activating Groq fallback: %s",
            error
        )

    try:
        generated_text = generate_with_groq(prompt)

        return {
            "text": generated_text,
            "provider": "Groq",
            "model": GROQ_MODEL
        }

    except Exception as groq_error:
        logger.exception("Both AI providers failed")

        raise RuntimeError(
            "Email generation failed. "
            f"Gemini error: {gemini_error_message}. "
            f"Groq error: {groq_error}."
        ) from groq_error



# Keep the original function for existing code compatibility
def generate_outreach_email(
    name,
    job_title,
    company,
    profile_summary,
    goal,
    tone,
    product_description,
    sender_name,
    sender_designation,
    sender_company
):
    result = generate_outreach_email_with_metadata(
        name=name,
        job_title=job_title,
        company=company,
        profile_summary=profile_summary,
        goal=goal,
        tone=tone,
        product_description=product_description,
        sender_name=sender_name,
        sender_designation=sender_designation,
        sender_company=sender_company
    )

    return result["text"]
