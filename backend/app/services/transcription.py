"""Transcription service using mlx-qwen3-asr and local LLM"""

import asyncio
import json
import os
import subprocess
from datetime import datetime
from typing import Optional
import logging
from motor.motor_asyncio import AsyncIOMotorDatabase
from openai import AsyncOpenAI

from ..config import settings
from ..models.schemas import TranscriptionStatus

logger = logging.getLogger(__name__)

try:
    from mlx_qwen3_asr import Session as ASRSession
    MLX_AVAILABLE = True
except ImportError:
    MLX_AVAILABLE = False
    logger.warning("mlx-qwen3-asr not installed. Run: pip install 'mlx-qwen3-asr[diarize]'")


# ---------------------------------------------------------------------------
# Formatting helpers
# ---------------------------------------------------------------------------

def _fmt_time(seconds: float) -> str:
    m = int(seconds // 60)
    s = int(seconds % 60)
    return f"{m:02d}:{s:02d}"


def _group_words_into_phrases(segments: list[dict], gap_threshold: float = 1.5) -> list[dict]:
    """Merge word-level timestamp segments into readable phrase-level chunks."""
    if not segments:
        return []

    phrases: list[dict] = []
    current: list[dict] = [segments[0]]

    for seg in segments[1:]:
        prev = current[-1]
        gap = (seg.get("start") or 0) - (prev.get("end") or 0)
        ends_sentence = prev["text"].rstrip().endswith((".", "!", "?", "؟", "،"))

        if gap > gap_threshold or ends_sentence:
            phrases.append({
                "start": current[0].get("start", 0),
                "end": current[-1].get("end", 0),
                "text": " ".join(w["text"].strip() for w in current).strip(),
            })
            current = [seg]
        else:
            current.append(seg)

    if current:
        phrases.append({
            "start": current[0].get("start", 0),
            "end": current[-1].get("end", 0),
            "text": " ".join(w["text"].strip() for w in current).strip(),
        })

    return phrases


def _format_transcript(result) -> str:
    """Format a TranscriptionResult into a readable timestamped transcript string."""
    # Preferred: diarized speaker segments
    if result.speaker_segments:
        lines = []
        for seg in result.speaker_segments:
            start = _fmt_time(seg.get("start", 0))
            speaker = seg.get("speaker", "SPEAKER")
            text = seg.get("text", "").strip()
            if text:
                lines.append(f"[{start}] {speaker}: {text}")
        return "\n".join(lines)

    # Word-level timestamps → group into readable phrases
    if result.segments:
        phrases = _group_words_into_phrases(result.segments)
        lines = []
        for phrase in phrases:
            start = _fmt_time(phrase["start"])
            text = phrase["text"]
            if text:
                lines.append(f"[{start}] {text}")
        return "\n".join(lines)

    # Fallback: plain text
    return result.text


def _get_audio_duration(path: str) -> str:
    """Return audio duration as MM:SS using ffprobe."""
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", path],
            capture_output=True, text=True, timeout=30,
        )
        duration_s = float(json.loads(out.stdout)["format"]["duration"])
        return f"{int(duration_s // 60):02d}:{int(duration_s % 60):02d}"
    except Exception:
        return "00:00"


def _parse_json_list(raw: str) -> list[str]:
    """Parse a JSON array from LLM output, tolerating markdown code fences."""
    raw = raw.strip()
    if "```" in raw:
        for part in raw.split("```"):
            part = part.strip()
            if part.startswith("json"):
                part = part[4:].strip()
            if part.startswith("["):
                raw = part
                break
    try:
        result = json.loads(raw)
        if isinstance(result, list):
            return [str(item) for item in result]
    except json.JSONDecodeError:
        pass
    return []


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------

class TranscriptionService:
    """Meeting audio transcription and summarization service.

    Uses mlx-qwen3-asr (Apple Silicon / MLX) for transcription and an
    OpenAI-compatible local LLM (Ollama / LM Studio) for summarization.
    """

    def __init__(self):
        self._asr_session: Optional["ASRSession"] = None
        self.llm_client: Optional[AsyncOpenAI] = None
        self._initialized = False

    async def initialize(self):
        """Load the ASR model and connect the LLM client (idempotent)."""
        if self._initialized:
            return

        if not MLX_AVAILABLE:
            raise RuntimeError(
                "mlx-qwen3-asr is not installed. "
                "Run: pip install 'mlx-qwen3-asr[diarize]'"
            )

        logger.info(f"Loading {settings.asr_model_name} via MLX (Apple Silicon)...")

        # Model loading is synchronous; run it off the event loop
        def _load():
            return ASRSession(model=settings.asr_model_name)

        self._asr_session = await asyncio.to_thread(_load)
        logger.info(f"✅ ASR model loaded: {settings.asr_model_name}")

        self.llm_client = AsyncOpenAI(
            base_url=settings.llm_api_base,
            api_key=settings.llm_api_key,
        )
        logger.info("✅ LLM client ready")

        self._initialized = True

    async def process_audio(
        self,
        meeting_id: str,
        audio_file_path: str,
        db: AsyncIOMotorDatabase,
    ):
        """Full pipeline: transcribe → summarize → persist results."""
        try:
            logger.info(f"Processing audio for meeting {meeting_id}")
            await self.initialize()

            await db.meetings.update_one(
                {"_id": meeting_id},
                {"$set": {"status": TranscriptionStatus.PROCESSING, "updated_at": datetime.utcnow()}},
            )

            transcript = await self.transcribe_audio(audio_file_path)

            # Persist transcript immediately so it's available even if LLM fails
            await db.meetings.update_one(
                {"_id": meeting_id},
                {"$set": {"transcript": transcript, "updated_at": datetime.utcnow()}},
            )

            # Run LLM tasks and duration concurrently
            summary, action_items, highlights, duration = await asyncio.gather(
                self.generate_summary(transcript),
                self.extract_action_items(transcript),
                self.extract_highlights(transcript),
                asyncio.to_thread(_get_audio_duration, audio_file_path),
            )

            await db.meetings.update_one(
                {"_id": meeting_id},
                {
                    "$set": {
                        "status": TranscriptionStatus.COMPLETED,
                        "summary": summary,
                        "action_items": action_items,
                        "highlights": highlights,
                        "duration": duration,
                        "updated_at": datetime.utcnow(),
                    }
                },
            )

            logger.info(f"✅ Meeting {meeting_id} processed successfully")

        except Exception as e:
            logger.error(f"Error processing meeting {meeting_id}: {e}")
            await db.meetings.update_one(
                {"_id": meeting_id},
                {"$set": {"status": TranscriptionStatus.FAILED, "updated_at": datetime.utcnow()}},
            )

    async def transcribe_audio(self, audio_file_path: str) -> str:
        """Transcribe audio file using mlx-qwen3-asr (auto language detection)."""
        logger.info(f"Transcribing: {audio_file_path}")

        use_diarize = bool(settings.pyannote_auth_token)
        if use_diarize:
            os.environ.setdefault("PYANNOTE_AUTH_TOKEN", settings.pyannote_auth_token)

        result = await self._asr_session.transcribe_async(
            audio_file_path,
            return_timestamps=True,
            diarize=use_diarize,
        )

        logger.info(f"Language detected: {result.language}")
        return _format_transcript(result)

    async def generate_summary(self, transcript: str) -> str:
        """Generate a concise meeting summary via local LLM."""
        try:
            response = await self.llm_client.chat.completions.create(
                model=settings.llm_model_name,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are an expert meeting assistant. "
                            "Summarize the following meeting transcript concisely "
                            "in the same language(s) as the transcript. "
                            "Focus on decisions made, topics covered, and outcomes."
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"Summarize this meeting transcript:\n\n{transcript}",
                    },
                ],
                temperature=0.3,
                max_tokens=512,
            )
            return response.choices[0].message.content.strip()
        except Exception as e:
            logger.error(f"Summary generation failed: {e}")
            return "Summary generation failed."

    async def extract_action_items(self, transcript: str) -> list[str]:
        """Extract action items from transcript via local LLM."""
        try:
            response = await self.llm_client.chat.completions.create(
                model=settings.llm_model_name,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are an expert meeting assistant. "
                            "Extract all action items from the meeting transcript. "
                            "Return ONLY a JSON array of strings, each being one action item. "
                            'Example: ["Action 1", "Action 2"]. No explanation, just the JSON array.'
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"Extract action items from:\n\n{transcript}",
                    },
                ],
                temperature=0.1,
                max_tokens=512,
            )
            return _parse_json_list(response.choices[0].message.content)
        except Exception as e:
            logger.error(f"Action item extraction failed: {e}")
            return []

    async def extract_highlights(self, transcript: str) -> list[str]:
        """Extract key highlights from transcript via local LLM."""
        try:
            response = await self.llm_client.chat.completions.create(
                model=settings.llm_model_name,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are an expert meeting assistant. "
                            "Extract 3-5 key highlights or important points from the meeting transcript. "
                            "Return ONLY a JSON array of strings. "
                            'Example: ["Highlight 1", "Highlight 2"]. No explanation, just the JSON array.'
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"Extract highlights from:\n\n{transcript}",
                    },
                ],
                temperature=0.1,
                max_tokens=512,
            )
            return _parse_json_list(response.choices[0].message.content)
        except Exception as e:
            logger.error(f"Highlight extraction failed: {e}")
            return []


# Global singleton — loaded once on first use
transcription_service = TranscriptionService()
