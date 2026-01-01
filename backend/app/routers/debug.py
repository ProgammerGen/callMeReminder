from fastapi import APIRouter, Depends, HTTPException
from app.services.auth import get_current_user
from app.config import settings
import requests
import logging
import urllib.parse

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/debug", tags=["debug"])


@router.get("/twilio")
async def check_twilio_number(current_user=Depends(get_current_user)):
    """Check whether the configured TWILIO_PHONE_NUMBER exists on the configured Twilio account.

    This endpoint is protected (requires authentication). It returns Twilio API response
    to help diagnose "Number Not Found on Twilio" errors.
    """
    sid = (getattr(settings, "twilio_account_sid", None) or "").strip()
    token = (getattr(settings, "twilio_auth_token", None) or "").strip()
    phone = (getattr(settings, "twilio_phone_number", None) or "").strip()

    if not sid or not token:
        raise HTTPException(status_code=400, detail="Twilio SID or auth token not configured in .env")
    if not phone:
        raise HTTPException(status_code=400, detail="TWILIO_PHONE_NUMBER not configured in .env")

    try:
        encoded = urllib.parse.quote(phone, safe="")
        url = f"https://api.twilio.com/2010-04-01/Accounts/{sid}/IncomingPhoneNumbers.json?PhoneNumber={encoded}"
        resp = requests.get(url, auth=(sid, token), timeout=15)
        data = None
        try:
            data = resp.json()
        except Exception:
            data = {"text": resp.text}

        found = False
        if isinstance(data, dict) and data.get("incoming_phone_numbers"):
            found = any(p.get("phone_number") == phone for p in data.get("incoming_phone_numbers", []))

        return {
            "checked_number": phone,
            "twilio_account_sid": sid,
            "status_code": resp.status_code,
            "found": found,
            "raw": data,
        }

    except requests.RequestException as e:
        logger.error("Error checking Twilio number: %s", e, exc_info=True)
        raise HTTPException(status_code=502, detail=f"Error contacting Twilio: {str(e)}")
