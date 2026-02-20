# Meetings Recorder

A full-stack web application for recording, transcribing, and summarizing meetings in Arabic and English. Built with FastAPI, Next.js, and local AI models. No cloud dependencies—everything runs locally.

## Features

- Audio recording and file upload with browser-based capture
- Multilingual transcription in Arabic and English using Qwen3-ASR
- AI-powered meeting summarization with configurable local LLM
- JWT-based authentication with role-based access control
- Admin panel for user and permission management
- Full meeting history with search and filtering
- PostgreSQL for auth and metadata, MongoDB for meeting data
- Responsive web interface built with Next.js and Tailwind CSS

## Architecture

### Frontend
- **Framework**: Next.js 16 (App Router)
- **Runtime**: Bun
- **UI**: Tailwind CSS + shadcn/ui components
- **Auth**: NextAuth.js v5 (Auth.js) with JWT
- **State**: React hooks + Zustand (available)

### Backend
- **Framework**: FastAPI (Python)
- **Databases**: 
  - PostgreSQL (authentication, sessions)
  - MongoDB (meetings, transcripts)
- **AI Models**:
  - Qwen3-ASR for speech recognition
  - Local LLM (OpenAI) for summarization (Shout out liquid/lfm2.5-1.2b)

## Quick Start

### Prerequisites

- Node.js 18+ or Bun
- Python 3.13+
- Docker & Docker Compose
- M-series Apple processor

### 1. Start Database Services

```bash
docker-compose up -d
```

### 2. Setup Backend


```bash
cd backend

# Install dependencies
uv sync

# Copy environment file and configure
cp .env.example .env
# Edit .env with your settings

# Start the server
uv run main.py
```

Backend will be available at: http://localhost:8000
API docs: http://localhost:8000/docs

### 3. Setup Frontend

```bash
cd frontend

# Install dependencies
bun install

# Copy environment file and configure
cp .env.example .env.local
# Edit .env.local with your settings

# Run development server
bun dev
```

Frontend will be available at: http://localhost:3000

## Project Structure

```
meetings-recorder/
├── backend/                 # FastAPI backend
│   ├── app/
│   │   ├── main.py         # FastAPI app entry
│   │   ├── config.py       # Configuration
│   │   ├── database.py     # Database connections
│   │   ├── models/         # Data models & schemas
│   │   ├── routers/        # API endpoints
│   │   ├── services/       # Business logic (AI processing)
│   │   └── utils/          # Utilities (auth, etc.)
│   ├── uploads/            # Audio files storage
│   ├── pyproject.toml      # Python dependencies
│   └── .env                # Environment variables
│
├── frontend/               # Next.js frontend
│   ├── src/
│   │   ├── app/           # App router pages
│   │   ├── components/    # React components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── lib/           # Utilities (auth, API client)
│   │   └── types/         # TypeScript types
│   ├── package.json       # Node dependencies
│   └── .env.local         # Environment variables
│
├── docker-compose.yml     # Docker services
└── README.md
```

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login and get JWT token
- `POST /api/auth/token` - OAuth2 token endpoint
- `GET /api/auth/me` - Get current user info

### Users
- `GET /api/users/me` - Get current user profile
- `PUT /api/users/me` - Update current user profile

### Meetings
- `POST /api/meetings/` - Create new meeting
- `POST /api/meetings/{id}/upload` - Upload audio file
- `GET /api/meetings/` - List meetings
- `GET /api/meetings/{id}` - Get meeting details
- `GET /api/meetings/{id}/audio` - Stream audio file
- `PUT /api/meetings/{id}` - Update meeting
- `DELETE /api/meetings/{id}` - Delete meeting

### Admin
- `GET /api/admin/users` - List all users
- `POST /api/admin/users` - Create user
- `PUT /api/admin/users/{id}` - Update user
- `DELETE /api/admin/users/{id}` - Delete user
- `GET /api/admin/stats` - System statistics

## AI Models Setup

### Qwen3-ASR Model

The transcription service uses `mlx-qwen3-asr` which runs natively on Apple Silicon via MLX. The model is downloaded automatically from Hugging Face on first run.

Configure in backend `.env`:
- `ASR_MODEL_NAME` — `Qwen/Qwen3-ASR-0.6B` (fast, ~1.2 GB) or `Qwen/Qwen3-ASR-1.7B` (accurate, ~3.4 GB)
- `ASR_QUANTIZE_BITS` — `4` (4.7× speedup, minimal accuracy loss), `8`, or `0` (fp16, no quantization)
- `PYANNOTE_AUTH_TOKEN` — optional HuggingFace token for speaker diarization

### Local LLM

For meeting summarization:

**Option 1: Ollama (Recommended)**
```bash
# Install and run
curl -fsSL https://ollama.ai/install.sh | sh
ollama pull mistral
ollama serve
```

**Option 2: Any OpenAI-compatible API**
- Update `LLM_API_BASE`, `LLM_MODEL_NAME`, and `LLM_API_KEY` in backend `.env`

## Deployment


### Manual Deployment

1. Set up PostgreSQL and MongoDB
2. Deploy backend (FastAPI) with Uvicorn
3. Build and deploy frontend with Next.js standalone mode

## Environment Variables

### Backend (.env)
- `MONGODB_URL` - MongoDB connection string
- `POSTGRES_*` - PostgreSQL connection details
- `SECRET_KEY` - JWT secret key
- `ASR_MODEL_NAME` - Qwen3-ASR model variant (e.g. `Qwen/Qwen3-ASR-0.6B`)
- `ASR_QUANTIZE_BITS` - Model quantization: `4`, `8`, or `0` (fp16)
- `PYANNOTE_AUTH_TOKEN` - HuggingFace token for speaker diarization (optional)
- `LLM_API_BASE` - Local LLM API endpoint
- `LLM_MODEL_NAME` - LLM model name (e.g. `mistral`)
- `LLM_API_KEY` - LLM API key if required
- `UPLOAD_DIR` - Directory for audio file storage
- `MAX_UPLOAD_SIZE_MB` - Maximum upload file size
- `FRONTEND_URL` - Frontend origin URL
- `CORS_ORIGINS` - Allowed CORS origins (JSON array)

### Frontend (.env.local)
- `NEXT_PUBLIC_API_URL` - Backend API URL
- `NEXTAUTH_URL` - NextAuth callback base URL
- `NEXTAUTH_SECRET` - NextAuth secret key
- `AUTH_SECRET` - Auth.js secret

### Creating an Admin Account
In the future I hope to make it so the first account created is the admin account, but for now you can make your account admin and get access to the admin panel is to run this psql command:

```sql
UPDATE users SET role = 'admin' WHERE email = 'your@email.com';
```

Using docker:

```bash
docker exec -it <container_name> psql -U <db_user> -d <db_name> -c "UPDATE users SET role = 'admin' WHERE email = 'your@email.com';"

```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
