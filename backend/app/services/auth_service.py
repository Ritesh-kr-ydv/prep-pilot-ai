from datetime import datetime, timedelta, timezone
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token
import jwt

from app.models.schemas import UserProfile


def verify_google_id_token(credential: str, client_id: str) -> UserProfile:
    """Verify a Google Identity Services ID token and extract the user profile."""
    if not client_id:
        raise ValueError("GOOGLE_CLIENT_ID is not configured on the server")

    payload = id_token.verify_oauth2_token(
        credential,
        google_requests.Request(),
        client_id,
    )
    return UserProfile(
        user_id=payload["sub"],
        email=payload.get("email", ""),
        name=payload.get("name", payload.get("email", "User")),
        picture=payload.get("picture"),
    )


def create_access_token(user: UserProfile, secret: str, expires_hours: int = 72) -> str:
    """Issue a signed HS256 JWT for the authenticated user."""
    now = datetime.now(timezone.utc)
    claims = {
        "sub": user.user_id,
        "email": user.email,
        "name": user.name,
        "picture": user.picture,
        "iat": now,
        "exp": now + timedelta(hours=expires_hours),
    }
    return jwt.encode(claims, secret, algorithm="HS256")


def decode_access_token(token: str, secret: str) -> UserProfile:
    """Decode and validate an application JWT."""
    claims = jwt.decode(token, secret, algorithms=["HS256"])
    return UserProfile(
        user_id=claims["sub"],
        email=claims.get("email", ""),
        name=claims.get("name", "User"),
        picture=claims.get("picture"),
    )
