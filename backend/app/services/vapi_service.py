import os
import requests
from typing import Optional
from app.config import settings
from app.models import Reminder
import logging

logger = logging.getLogger(__name__)


class VapiService:
    def __init__(self):
        self.api_key = settings.vapi_api_key
        self.base_url = "https://api.vapi.ai"
        self.assistant_id = settings.vapi_assistant_id
    
    def get_phone_numbers(self) -> Optional[list]:
        """
        Get list of phone numbers from Vapi account
        Returns list of phone number objects with their IDs
        """
        try:
            if not self.api_key:
                return None
            
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            }
            
            response = requests.get(
                f"{self.base_url}/phone-number",
                headers=headers,
                timeout=10
            )
            
            if response.status_code == 200:
                return response.json()
            else:
                logger.warning(f"Could not fetch phone numbers: {response.status_code} - {response.text}")
                return None
        except Exception as e:
            logger.warning(f"Error fetching phone numbers: {str(e)}")
            return None

    def make_call(self, reminder: Reminder) -> dict:
        """Make a call using VAPI API to the user's phone number.
        
        This method:
        1. Prepares the call payload with reminder message
        2. Sends request to VAPI API to initiate the call
        3. VAPI will call the user's phone number using Twilio
        4. VAPI will send webhook updates to /api/vapi/webhook
        
        Args:
            reminder: Reminder object containing phone number and message
            
        Returns:
            Dictionary with:
            - success: bool - Whether call was initiated successfully
            - call_id: str - VAPI call ID (if successful)
            - error: str - Error message (if failed)
        """
        try:
            if not self.api_key:
                logger.error("Vapi API key not configured")
                return {
                    "success": False,
                    "error": "Vapi API key not configured"
                }

            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            }

            # Prepare the reminder message to be spoken
            message = f"Hello, this is a reminder call. {reminder.title}. {reminder.message}"

            # If assistant_id is provided, use it (simpler approach)
            if self.assistant_id:
                # When using assistantId, we need phoneNumberId or phoneNumber at top level
                # phoneNumber is the caller's phone number (your Twilio number)
                # customer.number is the recipient's phone number
                payload = {
                    "assistantId": self.assistant_id,
                    "customer": {
                        "number": reminder.phone_number  # Recipient's phone number
                    },
                    "metadata": {
                        "reminder_id": str(reminder.id),
                        "reminder_title": reminder.title
                    }
                    # Note: serverUrl should be configured in the assistant settings in Vapi dashboard
                    # Do not include it in the payload when using assistantId
                }
                
                # Add phoneNumberId or phoneNumber - Vapi requires one of these
                if settings.vapi_phone_number_id:
                    payload["phoneNumberId"] = settings.vapi_phone_number_id
                    logger.info(f"Using Vapi phone number ID: {settings.vapi_phone_number_id}")
                elif settings.twilio_phone_number and settings.twilio_account_sid and settings.twilio_auth_token:
                    # Use phoneNumber as an object with Twilio credentials
                    payload["phoneNumber"] = {
                        "twilioPhoneNumber": settings.twilio_phone_number,
                        "twilioAccountSid": settings.twilio_account_sid,
                        "twilioAuthToken": settings.twilio_auth_token,
                        "name": "Reminder Call Number"
                    }
                    logger.info(f"Using phoneNumber object with Twilio credentials for: {settings.twilio_phone_number}")
                else:
                    logger.warning("No phoneNumberId or phoneNumber configured - call may fail")
                    logger.warning("Either set VAPI_PHONE_NUMBER_ID or configure TWILIO_PHONE_NUMBER, TWILIO_ACCOUNT_SID, and TWILIO_AUTH_TOKEN")
            else:
                # Create call with inline assistant configuration
                payload = {
                    "assistant": {
                        "model": {
                            "provider": "openai",
                            "model": "gpt-3.5-turbo",
                            "messages": [
                                {
                                    "role": "system",
                                    "content": f"You are a friendly reminder assistant. When the call connects, say exactly this message clearly and professionally: {message}. After delivering the message, ask if they need anything else, and if not, politely end the call."
                                }
                            ]
                        },
                        "voice": {
                            "provider": "11labs",
                            "voiceId": "21m00Tcm4TlvDq8ikWAM"
                        },
                        "firstMessage": message,
                        "serverUrl": f"{settings.effective_webhook_url}/api/vapi/webhook"
                    },
                    "customer": {
                        "number": reminder.phone_number  # Recipient's phone number
                    },
                    "metadata": {
                        "reminder_id": str(reminder.id),
                        "reminder_title": reminder.title
                    }
                }
                
                # Add phoneNumberId or phoneNumber - Vapi requires one of these (same as assistantId path)
                if settings.vapi_phone_number_id:
                    payload["phoneNumberId"] = settings.vapi_phone_number_id
                    logger.info(f"Using Vapi phone number ID: {settings.vapi_phone_number_id}")
                elif settings.twilio_phone_number and settings.twilio_account_sid and settings.twilio_auth_token:
                    # Use phoneNumber as an object with Twilio credentials
                    payload["phoneNumber"] = {
                        "twilioPhoneNumber": settings.twilio_phone_number,
                        "twilioAccountSid": settings.twilio_account_sid,
                        "twilioAuthToken": settings.twilio_auth_token,
                        "name": "Reminder Call Number"
                    }
                    logger.info(f"Using phoneNumber object with Twilio credentials for: {settings.twilio_phone_number}")
                else:
                    logger.warning("No phoneNumberId or phoneNumber configured - call may fail")
                    logger.warning("Either set VAPI_PHONE_NUMBER_ID or configure TWILIO_PHONE_NUMBER, TWILIO_ACCOUNT_SID, and TWILIO_AUTH_TOKEN")

            logger.info(f"Initiating Vapi call to {reminder.phone_number} for reminder: {reminder.title}")
            logger.info(f"Payload: {payload}")

            # Vapi API endpoint - use /call (confirmed correct endpoint)
            endpoint = f"{self.base_url}/call"
            logger.info(f"Calling Vapi API endpoint: {endpoint}")
            
            try:
                response = requests.post(
                    endpoint,
                    headers=headers,
                    json=payload,
                    timeout=30
                )
                
                logger.info(f"Vapi API response status: {response.status_code}")
                logger.info(f"Vapi API response: {response.text[:500]}")  # Log first 500 chars
                
                response.raise_for_status()
                result = response.json()
                
                # Check if the response contains error information even if HTTP 200
                # VAPI might return 200 but with error details in the response
                error_message = result.get("error") or result.get("message")
                if error_message and ("error" in error_message.lower() or "fail" in error_message.lower()):
                    logger.error(
                        f"VAPI returned error in response: {error_message} "
                        f"for reminder {reminder.id}"
                    )
                    return {
                        "success": False,
                        "error": error_message,
                        "call_id": result.get("id") or result.get("callId"),
                        "result": result
                    }
                
                # Check for error status in the result
                call_status = result.get("status", "").lower()
                if call_status in ["failed", "error", "rejected"]:
                    error_msg = result.get("error") or f"Call status: {call_status}"
                    logger.error(
                        f"VAPI call has error status: {call_status} "
                        f"for reminder {reminder.id}"
                    )
                    return {
                        "success": False,
                        "error": error_msg,
                        "call_id": result.get("id") or result.get("callId"),
                        "status": call_status,
                        "result": result
                    }
                
                logger.info(f"Successfully called Vapi API")
            except requests.exceptions.HTTPError as e:
                error_detail = ""
                try:
                    error_detail = e.response.json()
                except:
                    error_detail = e.response.text[:200]
                logger.error(f"Vapi API HTTP error: {e.response.status_code} - {error_detail}")
                raise
            except Exception as e:
                logger.error(f"Vapi API request error: {str(e)}", exc_info=True)
                raise
            
            call_id = result.get("id") or result.get("callId")
            logger.info(f"Vapi call initiated successfully for reminder {reminder.id}: call_id={call_id}")
            
            return {
                "success": True,
                "call_id": call_id,
                "status": result.get("status", "initiated"),
                "result": result
            }

        except requests.exceptions.HTTPError as e:
            error_detail = ""
            try:
                error_detail = e.response.json()
            except:
                error_detail = e.response.text
            logger.error(f"Vapi API HTTP error for reminder {reminder.id}: {e.response.status_code} - {error_detail}")
            return {
                "success": False,
                "error": f"HTTP {e.response.status_code}: {error_detail}"
            }
        except requests.exceptions.RequestException as e:
            logger.error(f"Vapi API request error for reminder {reminder.id}: {str(e)}", exc_info=True)
            return {
                "success": False,
                "error": str(e)
            }
        except Exception as e:
            logger.error(f"Unexpected error making Vapi call for reminder {reminder.id}: {str(e)}", exc_info=True)
            return {
                "success": False,
                "error": str(e)
            }

    def get_call_status(self, call_id: str) -> Optional[dict]:
        """
        Get the status of a call
        """
        try:
            headers = {
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            }

            response = requests.get(
                f"{self.base_url}/call/{call_id}",
                headers=headers,
                timeout=10
            )

            response.raise_for_status()
            return response.json()

        except Exception as e:
            logger.error(f"Error getting call status for {call_id}: {str(e)}")
            return None


vapi_service = VapiService()