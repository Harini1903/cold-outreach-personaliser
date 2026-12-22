import json
<<<<<<< HEAD
import os
import urllib.error
import urllib.request
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY", "")
bearer = HTTPBearer()


def get_current_user(creds: HTTPAuthorizationCredentials = Depends(bearer)) -> dict:
=======
import urllib.error
import urllib.request

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import SUPABASE_ANON_KEY, SUPABASE_URL

bearer = HTTPBearer()


def get_current_user(
    creds: HTTPAuthorizationCredentials = Depends(bearer),
) -> dict:
>>>>>>> origin/eature
    req = urllib.request.Request(
        f"{SUPABASE_URL}/auth/v1/user",
        headers={
            "Authorization": f"Bearer {creds.credentials}",
            "apikey": SUPABASE_ANON_KEY,
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read())
    except urllib.error.HTTPError:
<<<<<<< HEAD
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
=======
        raise HTTPException(401, "Invalid or expired token.")
    except (urllib.error.URLError, TimeoutError):
        raise HTTPException(503, "Authentication service unavailable.")
>>>>>>> origin/eature
