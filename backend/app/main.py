from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
import socketio
from socketio.exceptions import ConnectionRefusedError
from app.config import settings
from app.database.database import init_db, close_db
from app.database import database as db
from app.routers import auth, reminders, activity, vapi_webhook, debug
from app.services.scheduler import start_scheduler, shutdown_scheduler
from app.services.auth import verify_token
import logging
import traceback
from sqlalchemy import select

from app.models import User

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Call Me Reminder API",
    description="API for managing reminders with automatic phone calls",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# GZip compression
app.add_middleware(GZipMiddleware, minimum_size=1000)


# Include routers
app.include_router(auth.router)
app.include_router(reminders.router)
app.include_router(activity.router)
app.include_router(vapi_webhook.router)
app.include_router(debug.router)

# WebSocket setup
if settings.ws_enabled:
    sio = socketio.AsyncServer(cors_allowed_origins=[settings.frontend_url, "http://localhost:3000"])
    socketio_app = socketio.ASGIApp(sio, app)
    
    @sio.event
    async def connect(sid, environ, auth=None):
        token = None
        if isinstance(auth, dict):
            token = auth.get("token")

        if not token:
            raise ConnectionRefusedError("Missing auth token")

        email = verify_token(token)
        if email is None:
            raise ConnectionRefusedError("Invalid auth token")

        if db.async_session_factory is None:
            raise ConnectionRefusedError("Database not ready")

        async with db.async_session_factory() as session:
            result = await session.execute(select(User).where(User.email == email))
            user = result.scalar_one_or_none()

        if user is None:
            raise ConnectionRefusedError("User not found")

        room = f"user:{user.id}"
        await sio.save_session(sid, {"user_id": str(user.id), "room": room})
        await sio.enter_room(sid, room)
        logger.info(f"Client connected: {sid} (user_id={user.id})")
    
    @sio.event
    async def disconnect(sid):
        try:
            session = await sio.get_session(sid)
            user_id = session.get("user_id") if isinstance(session, dict) else None
        except Exception:
            user_id = None
        logger.info(f"Client disconnected: {sid} (user_id={user_id})")
    
    # Store the socketio instance for broadcasting
    app.sio = sio
else:
    app.sio = None


@app.on_event("startup")
async def startup_event():
    """Initialize database and start scheduler on application startup"""
    await init_db()
    start_scheduler()
    logger.info("Application started")


@app.on_event("shutdown")
async def shutdown_event():
    """Stop scheduler and close database on application shutdown"""
    shutdown_scheduler()
    await close_db()
    logger.info("Application shutdown")


@app.get("/")
async def root():
    return {
        "message": "Call Me Reminder API",
        "version": "1.0.0",
        "docs": "/docs"
    }


# Use socketio app if WebSocket is enabled
if settings.ws_enabled:
    app = socketio_app

