# Meetings Recorder Backend

FastAPI-based API for recording, transcribing, and summarizing meetings in Arabic and English using Qwen3-ASR and local LLM models.

## Features

- RESTful API for meeting management and audio upload
- Multilingual transcription (Arabic & English) with Qwen3-ASR
- AI-powered meeting summarization and minutes generation
- JWT-based authentication and session management
- User management with admin endpoints
- Dual database setup: PostgreSQL for auth, MongoDB for meeting data
- System statistics and analytics endpoints

## Tech Stack

- **Framework**: FastAPI
- **Databases**: 
  - PostgreSQL (authentication, sessions)
  - MongoDB (meetings, transcripts)
- **AI Models**:
  - Qwen3-ASR for transcription
  - Local LLM (Ollama/OpenAI-compatible) for summarization
- **Authentication**: JWT with OAuth2

## Setup

### Prerequisites

- Python 3.13+
- PostgreSQL
- MongoDB
- (Optional) CUDA-capable GPU for faster transcription

### Installation

1. Install dependencies:
```bash
pip install -e .
```

2. Copy environment file:
```bash
cp .env.example .env
```

3. Edit `.env` with your configuration:
   - Set database credentials
   - Configure AI model paths
   - Adjust other settings as needed

### Running the Server

Development mode with auto-reload:
```bash
python main.py
```

Or using uvicorn directly:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Production mode:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

## API Documentation

Once running, visit:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get token
- `GET /api/auth/me` - Get current user info

### Meetings
- `POST /api/meetings/` - Create new meeting
- `POST /api/meetings/{id}/upload` - Upload audio file
- `GET /api/meetings/` - List all meetings
- `GET /api/meetings/{id}` - Get meeting details
- `PUT /api/meetings/{id}` - Update meeting
- `DELETE /api/meetings/{id}` - Delete meeting

### Users
- `GET /api/users/me` - Get my profile
- `PUT /api/users/me` - Update my profile

### Admin
- `GET /api/admin/users` - List all users
- `POST /api/admin/users` - Create user
- `PUT /api/admin/users/{id}` - Update user
- `DELETE /api/admin/users/{id}` - Delete user
- `GET /api/admin/stats` - Get system statistics

## AI Model Setup

### Qwen3-ASR

The transcription service uses Qwen3-ASR for multilingual (Arabic/English) speech recognition.

To use the actual model:
1. Download the model from Hugging Face
2. Update `ASR_MODEL_PATH` in `.env`
3. Uncomment the model loading code in `app/services/transcription.py`

### Local LLM

For summarization, you can use:
- **Ollama**: https://ollama.ai/
- **LocalAI**: https://localai.io/
- Any OpenAI-compatible API

Configure the `LLM_API_BASE` and `LLM_MODEL_NAME` in `.env`.

## Project Structure

```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py              # FastAPI app
│   ├── config.py            # Configuration
│   ├── database.py          # Database connections
│   ├── models/              # Data models
│   │   ├── auth.py          # PostgreSQL models
│   │   └── schemas.py       # Pydantic schemas
│   ├── routers/             # API routes
│   │   ├── auth.py          # Authentication
│   │   ├── meetings.py      # Meetings CRUD
│   │   ├── users.py         # User management
│   │   └── admin.py         # Admin panel
│   ├── services/            # Business logic
│   │   └── transcription.py # AI processing
│   └── utils/               # Utilities
│       └── auth.py          # Auth helpers
├── uploads/                 # Audio files storage
├── models/                  # AI models cache
├── .env.example             # Environment template
├── pyproject.toml           # Dependencies
└── README.md
```

## Development

### Adding Dependencies

```bash
# Edit pyproject.toml, then:
pip install -e .
```

### Code Style

This project uses:
- Black for formatting
- Ruff for linting

```bash
pip install -e ".[dev]"
black .
ruff check .
```

## License

MIT
