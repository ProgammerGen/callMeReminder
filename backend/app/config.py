from __future__ import annotations

from typing import Optional

from dotenv import load_dotenv
from pydantic_settings import BaseSettings

# Load `.env` early so both local runs and Docker Compose work consistently.
load_dotenv()


class Settings(BaseSettings):
    # Database
    database_url: str = "sqlite+aiosqlite:///./reminders.db"

    # Integrations
    vapi_api_key: str = ""
    vapi_assistant_id: Optional[str] = None
    # VAPI requires either phoneNumberId (recommended) or phoneNumber for outbound calls.
    vapi_phone_number_id: Optional[str] = None
    twilio_account_sid: Optional[str] = None
    twilio_auth_token: Optional[str] = None
    twilio_phone_number: Optional[str] = None

    # URLs
    backend_url: str = "http://localhost:8000"
    frontend_url: str = "http://localhost:3000"

    # Auth (should come from .env in real deployments)
    jwt_secret: str

    # WebSockets
    ws_enabled: bool = False

    # VAPI WebSocket (optional). If set, scheduler will use WS to trigger calls.
    vapi_ws_url: Optional[str] = None
    vapi_ws_timeout_seconds: float = 20.0

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()
