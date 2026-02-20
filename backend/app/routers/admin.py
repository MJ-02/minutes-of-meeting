"""Admin router"""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List
import os

from ..database import get_postgres_session, get_mongodb
from ..models.auth import User
from ..models.schemas import UserResponse, UserUpdate, UserCreate, AdminStats
from ..utils.auth import get_current_active_admin, get_password_hash
from ..config import settings
import uuid

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/users", response_model=List[UserResponse])
async def get_all_users(
    skip: int = 0,
    limit: int = 100,
    current_admin: User = Depends(get_current_active_admin),
    session: AsyncSession = Depends(get_postgres_session)
):
    """Get all users (admin only)"""
    result = await session.execute(
        select(User).offset(skip).limit(limit).order_by(User.created_at.desc())
    )
    users = result.scalars().all()
    return users


@router.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user_as_admin(
    user_data: UserCreate,
    current_admin: User = Depends(get_current_active_admin),
    session: AsyncSession = Depends(get_postgres_session)
):
    """Create a new user (admin only)"""
    # Check if user already exists
    result = await session.execute(select(User).where(User.email == user_data.email))
    existing_user = result.scalar_one_or_none()
    
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create new user
    new_user = User(
        id=str(uuid.uuid4()),
        email=user_data.email,
        name=user_data.name,
        hashed_password=get_password_hash(user_data.password),
        role="user"
    )
    
    session.add(new_user)
    await session.commit()
    await session.refresh(new_user)
    
    return new_user


@router.put("/users/{user_id}", response_model=UserResponse)
async def update_user_as_admin(
    user_id: str,
    user_update: UserUpdate,
    current_admin: User = Depends(get_current_active_admin),
    session: AsyncSession = Depends(get_postgres_session)
):
    """Update a user (admin only)"""
    # Get user
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Update fields
    if user_update.name is not None:
        user.name = user_update.name
    
    if user_update.email is not None:
        # Check if email is already taken
        result = await session.execute(
            select(User).where(User.email == user_update.email, User.id != user_id)
        )
        if result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already in use"
            )
        user.email = user_update.email
    
    if user_update.password is not None:
        user.hashed_password = get_password_hash(user_update.password)
    
    if user_update.role is not None:
        user.role = user_update.role
    
    if user_update.is_active is not None:
        user.is_active = user_update.is_active
    
    await session.commit()
    await session.refresh(user)
    
    return user


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user_as_admin(
    user_id: str,
    current_admin: User = Depends(get_current_active_admin),
    session: AsyncSession = Depends(get_postgres_session),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Delete a user (admin only)"""
    # Prevent self-deletion
    if user_id == current_admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete your own account"
        )
    
    # Get user
    result = await session.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    # Delete user's meetings from MongoDB
    await db.meetings.delete_many({"user_id": user_id})
    
    # Delete user from PostgreSQL
    await session.delete(user)
    await session.commit()
    
    return None


@router.get("/stats", response_model=AdminStats)
async def get_admin_stats(
    current_admin: User = Depends(get_current_active_admin),
    session: AsyncSession = Depends(get_postgres_session),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Get system statistics (admin only)"""
    # Get total users
    result = await session.execute(select(func.count(User.id)))
    total_users = result.scalar_one()
    
    # Get active users
    result = await session.execute(select(func.count(User.id)).where(User.is_active == True))
    active_users = result.scalar_one()
    
    # Get total meetings
    total_meetings = await db.meetings.count_documents({})
    
    # Get completed meetings
    completed_meetings = await db.meetings.count_documents({"status": "completed"})
    
    # Calculate success rate
    transcription_success_rate = (
        (completed_meetings / total_meetings * 100) if total_meetings > 0 else 0
    )
    
    # Calculate storage used (simplified)
    upload_dir = settings.upload_dir
    storage_used_bytes = 0
    if os.path.exists(upload_dir):
        for dirpath, dirnames, filenames in os.walk(upload_dir):
            for filename in filenames:
                filepath = os.path.join(dirpath, filename)
                storage_used_bytes += os.path.getsize(filepath)
    
    storage_used_gb = storage_used_bytes / (1024 ** 3)
    
    return AdminStats(
        total_meetings=total_meetings,
        total_users=total_users,
        total_hours=0.0,  # TODO: Calculate from meeting durations
        active_users=active_users,
        transcription_success_rate=round(transcription_success_rate, 1),
        storage_used_gb=round(storage_used_gb, 2)
    )
