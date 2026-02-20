"""Main FastAPI application"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import logging

from .config import settings
from .database import (
    connect_mongodb,
    close_mongodb,
    init_postgres_db,
    close_postgres_db
)
from .routers import (
    auth_router,
    meetings_router,
    users_router,
    admin_router
)
from .services.transcription import transcription_service

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan events"""
    # Startup
    logger.info("Starting Meetings Recorder Backend...")
    
    # Connect to databases
    await connect_mongodb()
    await init_postgres_db()
    
    # Initialize transcription service
    try:
        await transcription_service.initialize()
    except Exception as e:
        logger.warning(f"Failed to initialize transcription service: {e}")
        logger.info("Continuing without transcription service...")
    
    logger.info("Application started successfully")
    
    yield
    
    # Shutdown
    logger.info("Shutting down...")
    await close_mongodb()
    await close_postgres_db()
    logger.info("Shutdown complete")


# Create FastAPI app
app = FastAPI(
    title="Meetings Recorder API",
    description="Backend API for recording, transcribing, and summarizing meetings in Arabic and English",
    version="0.1.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router, prefix="/api")
app.include_router(meetings_router, prefix="/api")
app.include_router(users_router, prefix="/api")
app.include_router(admin_router, prefix="/api")


@app.get("/")
async def root():
    """Root endpoint"""
    return {
        "message": "Meetings Recorder API",
        "version": "0.1.0",
        "status": "running",
        "docs": "/docs"
    }


@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "environment": settings.environment
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug
    )
