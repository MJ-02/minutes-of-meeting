"""Meetings router"""

from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form
from fastapi.responses import FileResponse
from motor.motor_asyncio import AsyncIOMotorDatabase
from typing import List, Optional
from datetime import datetime
import uuid
import os
import mimetypes
import aiofiles

from ..database import get_mongodb
from ..models.auth import User
from ..models.schemas import (
    MeetingCreate,
    MeetingResponse,
    MeetingUpdate,
    TranscriptionStatus,
    AudioUploadResponse
)
from ..utils.auth import get_current_user
from ..config import settings
from ..services.transcription import transcription_service

router = APIRouter(prefix="/meetings", tags=["Meetings"])


@router.post("/", response_model=MeetingResponse, status_code=status.HTTP_201_CREATED)
async def create_meeting(
    meeting_data: MeetingCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Create a new meeting record"""
    meeting = {
        "_id": str(uuid.uuid4()),
        "user_id": current_user.id,
        "title": meeting_data.title,
        "status": TranscriptionStatus.PENDING,
        "audio_file_path": None,
        "transcript": None,
        "summary": None,
        "action_items": [],
        "highlights": [],
        "notes": "",
        "attendees": meeting_data.attendees or [],
        "duration": None,
        "date": datetime.utcnow(),
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await db.meetings.insert_one(meeting)
    meeting["id"] = meeting.pop("_id")
    
    return MeetingResponse(**meeting)


@router.post("/{meeting_id}/upload", response_model=AudioUploadResponse)
async def upload_audio(
    meeting_id: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Upload audio file for a meeting and start transcription"""
    # Check if meeting exists and belongs to user
    meeting = await db.meetings.find_one({"_id": meeting_id, "user_id": current_user.id})
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found"
        )
    
    # Validate file type
    allowed_extensions = [".mp3", ".wav", ".m4a", ".ogg", ".flac", ".webm"]
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in allowed_extensions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type. Allowed: {', '.join(allowed_extensions)}"
        )
    
    # Create upload directory if it doesn't exist
    os.makedirs(settings.upload_dir, exist_ok=True)
    
    # Save file
    file_path = os.path.join(settings.upload_dir, f"{meeting_id}{file_ext}")
    
    async with aiofiles.open(file_path, 'wb') as out_file:
        content = await file.read()
        await out_file.write(content)
    
    file_size = len(content)
    
    # Update meeting with file path and status
    await db.meetings.update_one(
        {"_id": meeting_id},
        {
            "$set": {
                "audio_file_path": file_path,
                "status": TranscriptionStatus.PROCESSING,
                "updated_at": datetime.utcnow()
            }
        }
    )
    
    # Start transcription in background
    # Note: In production, use a task queue like Celery or background tasks
    import asyncio
    asyncio.create_task(transcription_service.process_audio(meeting_id, file_path, db))
    
    return AudioUploadResponse(
        meeting_id=meeting_id,
        filename=file.filename,
        size=file_size,
        message="Audio uploaded successfully. Transcription started."
    )


@router.get("/{meeting_id}/audio")
async def stream_audio(
    meeting_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Stream the audio file for a meeting"""
    meeting = await db.meetings.find_one({"_id": meeting_id, "user_id": current_user.id})
    if not meeting:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Meeting not found")

    file_path = meeting.get("audio_file_path")
    if not file_path or not os.path.exists(file_path):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Audio file not found")

    media_type, _ = mimetypes.guess_type(file_path)
    if not media_type:
        media_type = "audio/webm"

    return FileResponse(file_path, media_type=media_type, filename=os.path.basename(file_path))


@router.get("/", response_model=List[MeetingResponse])
async def get_meetings(
    skip: int = 0,
    limit: int = 100,
    status_filter: Optional[TranscriptionStatus] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Get all meetings for current user"""
    query = {"user_id": current_user.id}
    if status_filter:
        query["status"] = status_filter
    
    cursor = db.meetings.find(query).sort("created_at", -1).skip(skip).limit(limit)
    meetings = await cursor.to_list(length=limit)
    
    # Transform _id to id
    for meeting in meetings:
        meeting["id"] = meeting.pop("_id")
    
    return [MeetingResponse(**meeting) for meeting in meetings]


@router.get("/{meeting_id}", response_model=MeetingResponse)
async def get_meeting(
    meeting_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Get a specific meeting"""
    meeting = await db.meetings.find_one({"_id": meeting_id, "user_id": current_user.id})
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found"
        )
    
    meeting["id"] = meeting.pop("_id")
    return MeetingResponse(**meeting)


@router.put("/{meeting_id}", response_model=MeetingResponse)
async def update_meeting(
    meeting_id: str,
    meeting_update: MeetingUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Update a meeting"""
    meeting = await db.meetings.find_one({"_id": meeting_id, "user_id": current_user.id})
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found"
        )
    
    # Build update dict
    update_data = {}
    if meeting_update.title is not None:
        update_data["title"] = meeting_update.title
    if meeting_update.notes is not None:
        update_data["notes"] = meeting_update.notes
    if meeting_update.attendees is not None:
        update_data["attendees"] = meeting_update.attendees
    
    if update_data:
        update_data["updated_at"] = datetime.utcnow()
        await db.meetings.update_one(
            {"_id": meeting_id},
            {"$set": update_data}
        )
    
    # Get updated meeting
    updated_meeting = await db.meetings.find_one({"_id": meeting_id})
    updated_meeting["id"] = updated_meeting.pop("_id")
    
    return MeetingResponse(**updated_meeting)


@router.delete("/{meeting_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_meeting(
    meeting_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_mongodb)
):
    """Delete a meeting"""
    meeting = await db.meetings.find_one({"_id": meeting_id, "user_id": current_user.id})
    if not meeting:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meeting not found"
        )
    
    # Delete audio file if exists
    if meeting.get("audio_file_path") and os.path.exists(meeting["audio_file_path"]):
        os.remove(meeting["audio_file_path"])
    
    # Delete from database
    await db.meetings.delete_one({"_id": meeting_id})
    
    return None
