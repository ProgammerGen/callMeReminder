from fastapi import APIRouter, Depends
from app.schemas.auth import LoginRequest, Token
from app.schemas.user import UserResponse
from app.services.auth import create_access_token, get_or_create_user, get_current_user as get_current_user_dep
from datetime import timedelta
from sqlalchemy.ext.asyncio import AsyncSession

from app.database.database import get_session

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=Token)
async def login(request: LoginRequest, session: AsyncSession = Depends(get_session)):
    user = await get_or_create_user(request.email, session)
    
    access_token = create_access_token(
        data={"sub": user.email},
        expires_delta=timedelta(days=7)
    )
    
    return {"access_token": access_token, "token_type": "bearer"}


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(current_user = Depends(get_current_user_dep)):
    return UserResponse(id=current_user.id, email=current_user.email, created_at=current_user.created_at)