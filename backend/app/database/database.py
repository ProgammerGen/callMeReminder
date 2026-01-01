import logging
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.config import settings
from app.models import Base

logger = logging.getLogger(__name__)

engine: AsyncEngine | None = None
async_session_factory: async_sessionmaker[AsyncSession] | None = None


async def init_db() -> None:
    """Initialize DB engine/session factory.

    Tables are auto-created on startup.
    """
    global engine, async_session_factory

    db_url = (settings.database_url or "").strip()
    if not db_url:
        raise ValueError("DATABASE_URL is empty. Please set it in your .env file")

    if engine is None:
        logger.info("Connecting to database: %s", db_url)
        engine = create_async_engine(db_url, future=True)
        async_session_factory = async_sessionmaker(engine, expire_on_commit=False)

        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)


async def close_db() -> None:
    """Dispose SQLAlchemy engine."""
    global engine
    if engine is not None:
        await engine.dispose()
        engine = None
        logger.info("Database engine disposed")


async def get_session() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI dependency for DB sessions."""
    if async_session_factory is None:
        raise RuntimeError("Database not initialized. Call init_db() at startup.")
    async with async_session_factory() as session:
        yield session