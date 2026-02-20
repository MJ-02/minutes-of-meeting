"""Database connections and session management"""

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from typing import AsyncGenerator
import asyncpg
from .config import settings

# MongoDB Setup
mongodb_client: AsyncIOMotorClient | None = None
mongodb_db: AsyncIOMotorDatabase | None = None


async def get_mongodb() -> AsyncIOMotorDatabase:
    """Get MongoDB database instance"""
    if mongodb_db is None:
        raise RuntimeError("MongoDB not connected")
    return mongodb_db


async def connect_mongodb():
    """Connect to MongoDB"""
    global mongodb_client, mongodb_db
    try:
        # Create MongoDB client with serverSelectionTimeout
        mongodb_client = AsyncIOMotorClient(
            settings.mongodb_url,
            serverSelectionTimeoutMS=5000  # 5 second timeout
        )
        
        # Get database reference
        mongodb_db = mongodb_client[settings.mongodb_db_name]
        
        # Verify connection by pinging
        await mongodb_client.admin.command('ping')
        
        # List databases to check if our database exists
        db_list = await mongodb_client.list_database_names()
        if settings.mongodb_db_name not in db_list:
            print(f"MongoDB database '{settings.mongodb_db_name}' doesn't exist yet - will be created on first write")
        else:
            print(f"Connected to existing MongoDB database: {settings.mongodb_db_name}")
        
        print(f"MongoDB connection successful")
        
    except Exception as e:
        error_msg = str(e)
        print(f"Failed to connect to MongoDB: {error_msg}")
        
        # Provide helpful error messages
        if "Authentication failed" in error_msg:
            print("Check your MongoDB credentials in .env file")
            print("   If MongoDB doesn't require auth, use: MONGODB_URL=mongodb://localhost:27017")
            print("   If it requires auth, use: MONGODB_URL=mongodb://username:password@localhost:27017/?authSource=admin")
        elif "Connection refused" in error_msg:
            print("Is MongoDB running? Start it with: brew services start mongodb-community")
        
        raise


async def close_mongodb():
    """Close MongoDB connection"""
    global mongodb_client
    if mongodb_client:
        mongodb_client.close()
        print("Closed MongoDB connection")


# PostgreSQL Setup (SQLAlchemy)
Base = declarative_base()

engine = create_async_engine(
    settings.postgres_url,
    echo=settings.debug,
    future=True
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


async def get_postgres_session() -> AsyncGenerator[AsyncSession, None]:
    """Get PostgreSQL session"""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


async def create_postgres_database_if_not_exists():
    """Create PostgreSQL database if it doesn't exist"""
    # Connect to the default 'postgres' database to check/create our target database
    default_db_url = f"postgresql+asyncpg://{settings.postgres_user}:{settings.postgres_password}@{settings.postgres_host}:{settings.postgres_port}/postgres"
    
    try:
        # Use asyncpg directly to check and create database
        conn = await asyncpg.connect(
            host=settings.postgres_host,
            port=settings.postgres_port,
            user=settings.postgres_user,
            password=settings.postgres_password,
            database='postgres'
        )
        
        try:
            # Check if database exists
            result = await conn.fetchval(
                "SELECT 1 FROM pg_database WHERE datname = $1",
                settings.postgres_db
            )
            
            if result is None:
                # Database doesn't exist, create it
                print(f"PostgreSQL database '{settings.postgres_db}' doesn't exist - creating it...")
                # Cannot use parameterized query for CREATE DATABASE
                await conn.execute(f'CREATE DATABASE "{settings.postgres_db}"')
                print(f"Created PostgreSQL database: {settings.postgres_db}")
            else:
                print(f"PostgreSQL database '{settings.postgres_db}' already exists")
        finally:
            await conn.close()
    except Exception as e:
        print(f"Failed to create PostgreSQL database: {e}")
        raise


async def init_postgres_db():
    """Initialize PostgreSQL database tables"""
    # First ensure the database exists
    await create_postgres_database_if_not_exists()
    
    # Now create tables in the database
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("PostgreSQL tables initialized")


async def close_postgres_db():
    """Close PostgreSQL connection"""
    await engine.dispose()
    print("Closed PostgreSQL connection")
