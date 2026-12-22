# Cold Outreach Personaliser

An AI-powered cold outreach platform that generates personalized B2B emails, creates follow-up messages, processes multiple prospects through CSV uploads, and schedules follow-up events using Google Calendar.

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Technology Stack](#technology-stack)
- [AI Models and Selection](#ai-models-and-selection)
- [Application Workflow](#application-workflow)
- [Database Design](#database-design)
- [API Documentation](#api-documentation)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [Local Installation and Setup](#local-installation-and-setup)
- [Running Tests](#running-tests)
- [Deployment](#deployment)
- [Error Handling](#error-handling)
- [Future Enhancements](#future-enhancements)

---

## Overview

Cold Outreach Personaliser is a full-stack application designed to simplify and automate personalized B2B email outreach.

Users can enter prospect information, describe their product or service, choose an email tone, and generate personalized outreach emails using AI.

The application also supports bulk email generation through CSV uploads, maintains a history of generated emails in PostgreSQL, and integrates with Google Calendar to schedule follow-up events.

The application uses Gemini as its primary AI model and Groq as a fallback provider to improve generation reliability.

## Problem Statement

Traditional cold outreach requires sales and business development professionals to manually research prospects, write personalized emails, prepare follow-up messages, and manage follow-up schedules.

This process can be time-consuming, repetitive, and difficult to manage when reaching out to multiple prospects.

The Cold Outreach Personaliser addresses these challenges by automating email generation, bulk processing, history management, and follow-up scheduling through a single platform.

## Key Features

### 1. AI-Powered Email Generation
- Generate personalized B2B outreach emails.
- Customize emails using prospect and company information.
- Select the desired communication tone.
- Generate relevant email subjects and body content.

### 2. Automated Follow-Up Generation
- Generate a follow-up message along with every outreach email.
- Maintain consistent communication with prospects.

### 3. Bulk Email Generation
- Upload CSV files containing multiple prospect records.
- Generate personalized emails for multiple prospects.
- Download the processed CSV with generated subjects, emails, and follow-up messages.

### 4. Email History Management
- Store generated emails in PostgreSQL.
- Retrieve previously generated emails.
- Track the AI provider and model used for generation.
- Maintain records of scheduled follow-up events.

### 5. Google Calendar Integration
- Connect a Google account using OAuth 2.0.
- Retrieve accessible Google Calendars.
- Access Calendar tools through Google's MCP server.
- Schedule follow-up events.
- Store the Google Calendar event ID, link, and scheduled time against the corresponding email history record.
- Prevent duplicate follow-up event creation for the same history record.

### 6. AI Provider Fallback
- Gemini is used as the primary provider.
- Groq is activated if Gemini generation fails.
- Temporary Gemini failures are retried before switching providers.

---

## System Architecture

The application follows a client-server architecture with separate frontend and backend services.

### Architecture Diagram

```mermaid
flowchart TD
    U[User] --> FE[React + Vite Frontend]

    FE --> API[FastAPI Backend]

    API --> GEN[AI Generation Service]

    GEN --> GEM[Gemini API]
    GEN --> GROQ[Groq API]

    API --> DB[(Supabase PostgreSQL)]

    API --> CAL[Google Calendar Service]

    CAL --> OAUTH[Google OAuth 2.0]
    CAL --> MCP[Google Calendar MCP Server]

    MCP --> GC[Google Calendar]

    API --> FE
    FE --> U
```

### Architecture Components

| Component | Responsibility |
|---|---|
| React Frontend | User interface and application interaction |
| Axios | Sends HTTP requests to the backend |
| FastAPI | Handles API requests and application logic |
| Gemini Service | Generates personalized outreach emails |
| Groq Service | Provides fallback AI generation |
| SQLAlchemy | Handles database operations |
| Supabase PostgreSQL | Stores email history and calendar details |
| Supabase Auth | Verifies user login tokens |
| Google OAuth 2.0 | Authenticates Google Calendar access |
| Google Calendar MCP | Provides Calendar tools and operations |
| Google Calendar | Stores scheduled follow-up events |

### Request Flow

1. The user enters prospect information or uploads a CSV file.
2. The React frontend sends the request to the FastAPI backend.
3. The backend verifies the login token and validates the submitted information.
4. The AI service generates the outreach email and follow-up message.
5. Gemini is attempted first, with retries for temporary failures.
6. Groq is used if Gemini generation fails.
7. The backend extracts the subject, email body, and follow-up message.
8. Generated information is saved in PostgreSQL.
9. The response is returned to the frontend.
10. When a follow-up is scheduled, Google Calendar creates an event and the event details are saved against the email history record.

---

## Technology Stack

| Category | Technology |
|---|---|
| Frontend | React 19 |
| Programming Language | TypeScript |
| Frontend Build Tool | Vite |
| Styling | Tailwind CSS |
| HTTP Client | Axios |
| Backend | Python |
| Backend Framework | FastAPI |
| Data Validation | Pydantic |
| AI Provider 1 | Google Gemini |
| AI Provider 2 | Groq |
| Primary AI Model | gemini-3.5-flash-lite |
| Fallback AI Model | openai/gpt-oss-20b |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| ORM | SQLAlchemy |
| Database Driver | Psycopg |
| Bulk Data Processing | Pandas |
| Calendar Authentication | Google OAuth 2.0 |
| Calendar Integration | Google Calendar MCP |
| Testing | pytest |
| Backend Deployment | Render |
| Frontend Deployment | Vercel |

---

## AI Models and Selection

The application uses two AI providers to generate personalized outreach emails.

### 1. Google Gemini — Primary Model

**Model:** `gemini-3.5-flash-lite`

Gemini is the primary model used for generating outreach emails.

It receives structured prospect information and generates three sections:

- Email subject
- Personalized email body
- Follow-up message

**Why Gemini?**

- Designed for fast AI inference.
- Suitable for structured text-generation tasks.
- Supports personalized content generation.
- Provides an efficient primary generation option.

### 2. Groq — Fallback Model

**Model:** `openai/gpt-oss-20b`

Groq is used as the fallback AI provider when Gemini generation fails.

It receives the same prompt and follows the same required output format.

**Why Groq?**

- Provides an alternative AI inference provider.
- Helps maintain generation availability when the primary provider encounters failures.
- Reduces dependence on a single AI service.

### AI Fallback and Retry Mechanism

The application implements retry handling for temporary Gemini failures.

The retry delays are:

| Attempt | Action |
|---|---|
| First attempt | Generate using Gemini |
| Retry 1 | Wait 1 second |
| Retry 2 | Wait 4 seconds |
| Final fallback | Switch to Groq |

The application retries Gemini for these temporary failure conditions:

- HTTP 429 — Rate limit
- HTTP 500 — Internal server error
- HTTP 502 — Bad gateway
- HTTP 503 — Service unavailable
- HTTP 504 — Gateway timeout
- Connection and timeout-related failures

If Gemini still fails, Groq is activated.

The backend records the actual AI provider and model used for each generated email in the database.

---

## Application Workflow

### Single Email Generation

The user provides:

- Prospect name
- Job title
- Company
- Profile summary
- Outreach goal
- Desired email tone
- Product or service description
- Sender name
- Sender designation
- Sender company

The AI service uses these details to create a personalized email.

### Bulk Email Generation

The user uploads a CSV file containing prospect information.

The CSV must include the following columns:

```csv
name,job_title,company,profile_summary,goal,tone,product_description,sender_name,sender_designation,sender_company
```

The backend validates the CSV, processes each prospect, and generates:

- `generated_subject`
- `generated_email`
- `follow_up_message`

The processed CSV is returned as a downloadable file.

### Follow-Up Scheduling

1. Select an email history record.
2. Provide the event title and scheduled start and end times.
3. The backend verifies the corresponding history record.
4. Google Calendar creates the event.
5. The returned event ID, event link, and scheduled time are stored in PostgreSQL.

---

## Database Design

The application uses Supabase PostgreSQL with SQLAlchemy ORM.

### Table: `email_history`

The `email_history` table stores generated outreach emails and their associated prospect information.

| Column | Description |
|---|---|
| id | Unique history record ID |
| prospect_name | Prospect name |
| job_title | Prospect job title |
| company | Prospect company |
| profile_summary | Prospect profile information |
| goal | Outreach objective |
| tone | Selected email tone |
| product_description | Product or service details |
| sender_name | Sender name |
| sender_designation | Sender designation |
| sender_company | Sender company |
| generated_subject | Generated email subject |
| generated_email | Generated email body |
| follow_up_message | Generated follow-up message |
| ai_provider | AI provider used |
| ai_model | AI model used |
| calendar_event_id | Google Calendar event ID |
| calendar_event_link | Google Calendar event URL |
| follow_up_scheduled_at | Scheduled follow-up time |
| created_at | Record creation timestamp |

The Calendar-related fields are nullable because an email can be generated without scheduling a follow-up.

Database tables are created through SQLAlchemy metadata during application startup.

---

## API Documentation

The backend exposes REST APIs through FastAPI.

Interactive API documentation is available at:

```text
http://localhost:8000/docs
```

All email and calendar endpoints require a Supabase login token, except the OAuth callback:

```text
Authorization: Bearer <access_token>
```

### General Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | API welcome message |
| GET | `/health` | Backend health check |

### Email Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/generate-email` | Generate a personalized email |
| POST | `/generate-batch` | Generate emails from an uploaded CSV |
| GET | `/history` | Retrieve generated email history |

### Calendar Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/calendar/connect` | Start Google OAuth connection |
| GET | `/calendar/oauth/callback` | Handle OAuth callback |
| GET | `/calendar/status` | Check Calendar connection |
| GET | `/calendar/calendars` | Retrieve accessible calendars |
| GET | `/calendar/tools` | Retrieve available Calendar MCP tools |
| POST | `/calendar/create-event` | Create and link a follow-up event |

### Single Email Request Example

`POST /generate-email`

```json
{
  "name": "Rahul",
  "job_title": "Marketing Manager",
  "company": "ABC Technologies",
  "profile_summary": "Experienced marketing professional",
  "goal": "Introduce our AI marketing automation platform",
  "tone": "Professional",
  "product_description": "AI-powered marketing automation platform",
  "sender_name": "Harini",
  "sender_designation": "Business Development Executive",
  "sender_company": "XYZ Solutions"
}
```

### Sample Response

```json
{
  "success": true,
  "history_id": 5,
  "generated_email": "SUBJECT: AI marketing automation for ABC Technologies...",
  "provider": "Gemini",
  "model": "gemini-3.5-flash-lite"
}
```

The generated email contains the subject, email body, and follow-up message.

---

## Environment Variables

Environment variables store API credentials, database connection details, and application configuration.

Never commit actual API keys, passwords, OAuth secrets, or access tokens to GitHub.

### Backend Environment Variables

Create a `.env` file inside the `backend` directory.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string used by SQLAlchemy to connect to Supabase |
| `GEMINI_API_KEY` | Authenticates requests to the Google Gemini API |
| `GEMINI_PRIMARY_MODEL` | Specifies the primary Gemini model |
| `GROQ_API_KEY` | Authenticates requests to the Groq API |
| `GROQ_MODEL` | Specifies the fallback Groq model |
| `GOOGLE_CLIENT_ID` | Identifies the Google OAuth application |
| `GOOGLE_CLIENT_SECRET` | Authenticates the application during Google OAuth token exchange |
| `GOOGLE_REDIRECT_URI` | Defines the OAuth callback URL used after Google authorization |
| `SUPABASE_URL` | Supabase project URL, used by the backend to verify login tokens |
| `SUPABASE_ANON_KEY` | Supabase public anon key, sent with token verification requests |

### Backend `.env` Example

```env
# PostgreSQL Database
DATABASE_URL=postgresql://USERNAME:PASSWORD@HOST:PORT/postgres?sslmode=require

# Google Gemini
GEMINI_API_KEY=your_gemini_api_key
GEMINI_PRIMARY_MODEL=gemini-3.5-flash-lite

# Groq Fallback
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b

# Google Calendar OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI=http://localhost:8000/calendar/oauth/callback

# Supabase Auth
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_ANON_KEY=your_supabase_anon_key
```

**Important:**

- Replace all placeholder values with your actual credentials.
- URL-encode special characters in the database password when required.
- Use the correct production redirect URI for the deployed backend.
- Add the same redirect URI to the authorized redirect URIs in Google Cloud Console.
- Keep the `.env` file private.

### Frontend Environment Variables

Create a `.env` file inside the `frontend` directory.

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | Specifies the base URL of the FastAPI backend used by the React frontend |
| `VITE_SUPABASE_URL` | Supabase project URL used for sign-in |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key (never the service_role key) |

### Frontend `.env` Example

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

For production deployment, use your deployed Render backend URL:

```env
VITE_API_BASE_URL=https://your-backend.onrender.com
```

Vite exposes variables prefixed with `VITE_` to the browser. Therefore, never place private API keys, database passwords, or OAuth client secrets in frontend environment variables.

---

## Project Structure

```text
cold-outreach-personaliser/
│
├── backend/
│   ├── app/
│   │   ├── database/
│   │   │   ├── connection.py
│   │   │   ├── models.py
│   │   │   └── init_db.py
│   │   ├── routes/
│   │   │   └── calendar.py
│   │   ├── services/
│   │   │   ├── batch_service.py
│   │   │   ├── calendar_service.py
│   │   │   ├── email_service.py
│   │   │   └── gemini_service.py
│   │   ├── auth.py
│   │   ├── config.py
│   │   └── main.py
│   ├── tests/
│   ├── .env.example
│   ├── .gitignore
│   ├── pytest.ini
│   ├── requirements.txt
│   └── requirements-dev.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── services/
│   │   │   └── api.ts
│   │   ├── types/
│   │   └── utils/
│   ├── public/
│   ├── package.json
│   ├── vite.config.ts
│   └── .env.example
│
└── README.md
```

---

## Local Installation and Setup

### Prerequisites

Install the following:

- Python 3.10 or later
- Node.js and npm
- Git
- Google Gemini API key
- Groq API key
- Supabase project (PostgreSQL database and Auth)
- Google Cloud OAuth credentials for Calendar integration

### 1. Clone the Repository

```bash
git clone https://github.com/Harini1903/cold-outreach-personaliser.git
```

Navigate into the project:

```bash
cd cold-outreach-personaliser
```

### 2. Set Up the Backend

Navigate to the backend directory:

```bash
cd backend
```

Create a virtual environment:

```bash
python -m venv venv
```

Activate the environment on Windows:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create the backend `.env` file and configure the required environment variables.

Start the FastAPI server:

```bash
uvicorn app.main:app --reload
```

Backend URL:

```text
http://localhost:8000
```

Swagger API documentation:

```text
http://localhost:8000/docs
```

### 3. Set Up the Frontend

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a frontend `.env` file:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Start the Vite development server:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:3000
```

### 4. Verify the Application

- Open the frontend in your browser.
- Sign in.
- Confirm that the backend is reachable.
- Generate a personalized email.
- Upload a CSV file to test bulk generation.
- Open email history to verify database persistence.
- Connect Google Calendar and test follow-up scheduling.

---

## Running Tests

The backend tests use an in-memory SQLite database, dummy credentials and mocked external services, so no real API keys are needed.

From the project root, with the virtual environment activated:

```bash
cd backend
pip install -r requirements-dev.txt
python -m pytest -q
```

The tests cover authentication, email generation, Gemini retries and Groq fallback, CSV batch processing, email history and Google Calendar routes.

---

## Deployment

The application uses separate hosting services for the frontend and backend.

### Backend Deployment — Render

Recommended configuration:

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |

Add all backend environment variables in the Render dashboard.

Also configure the backend CORS settings to allow requests from the deployed Vercel frontend domain.

### Frontend Deployment — Vercel

Recommended configuration:

| Setting | Value |
|---|---|
| Framework Preset | Vite |
| Root Directory | `frontend` |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | `dist` |

Add the frontend environment variables:

```env
VITE_API_BASE_URL=https://your-backend.onrender.com
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

After configuring the environment variables, deploy the application.

**Note:** Vite environment variables are applied during the build, so redeploy the frontend after changing them.

### Google Calendar Production Configuration

For the production Calendar integration:

1. Configure the production backend callback URL in Google Cloud Console.
2. Set `GOOGLE_REDIRECT_URI` to the matching production callback URL.
3. Add the production backend URL to the Google OAuth authorized redirect URIs.
4. Complete Google OAuth authorization.
5. Verify `/calendar/status` and `/calendar/calendars`.

The backend stores Calendar OAuth tokens in `calendar_tokens.json`. This file is excluded from Git. For production, use persistent secure storage so tokens survive service restarts and redeployments.

---

## Error Handling

The application includes error handling at different stages of processing.

### Authentication
- Rejects requests without a valid login token.
- Returns 401 for invalid or expired tokens.
- Returns 503 if the authentication service is unreachable.

### AI Generation
- Retries Gemini for temporary failures.
- Activates Groq if Gemini fails.
- Returns an error if both providers fail.

### CSV Processing
- Validates file type.
- Checks for empty files.
- Validates required CSV columns.
- Handles individual row failures.

### Database Operations
- Uses SQLAlchemy sessions.
- Commits successfully processed records.
- Rolls back failed transactions.

### Google Calendar
- Validates Google OAuth connection.
- Checks that the email history record exists.
- Prevents duplicate follow-up scheduling.
- Stores the Calendar event details in PostgreSQL.

---

## Future Enhancements

- Prospect research using company websites and professional profiles.
- More advanced email personalization.
- Additional AI provider integrations.
- Email sending integration through Gmail.
- Follow-up reminders and automated follow-up workflows.
- Analytics dashboard for outreach performance.
- Email engagement tracking.
- Advanced campaign management and prospect segmentation.

---

## Author

**P. Harini**

B.Tech — Artificial Intelligence and Data Science

GitHub: [Harini1903](https://github.com/Harini1903)

---

## License

This project is developed for learning and demonstration purposes. Add an appropriate open-source license before redistributing the project.