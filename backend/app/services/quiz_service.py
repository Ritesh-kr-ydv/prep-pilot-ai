import json
from typing import Any
from google import genai
from google.genai import types
from pydantic import BaseModel

from app.core.config import Settings
from app.models.schemas import (
    FlashcardResponse,
    GeneratePrepRequest,
    InterviewResponse,
    QuizResponse,
)
from app.services.rag_service import format_context_and_citations
from app.services.vector_store import VectorStore

MODE_CONFIG: dict[str, tuple[type[BaseModel], str]] = {
    "mcq": (
        QuizResponse,
        "Generate multiple-choice quiz questions with 4 distinct options each, the 0-based correct_index, a concise explanation, and source_ref.",
    ),
    "flashcard": (
        FlashcardResponse,
        "Generate concise study flashcards with a clear concept/question on the front, a crisp answer on the back, and source_ref.",
    ),
    "interview": (
        InterviewResponse,
        "Generate realistic technical mock interview questions tailored to the user's code and notes, including category (e.g. Architecture, Code Deep-Dive, Concepts), expected_key_points, a likely follow_up question, and source_ref.",
    ),
}


class QuizService:
    """Generates structured quizzes, flashcards, and mock interview questions from indexed sources."""

    def __init__(self, settings: Settings, vector_store: VectorStore) -> None:
        self._settings = settings
        self._store = vector_store

    def _get_client(self) -> genai.Client:
        if not self._settings.gemini_api_key:
            raise ValueError("GEMINI_API_KEY is not configured. Add it to backend/.env")
        return genai.Client(api_key=self._settings.gemini_api_key)

    def generate_prep(self, req: GeneratePrepRequest, user_id: str | None = None) -> dict[str, Any]:
        """Retrieve relevant context and generate structured study/interview material."""
        if req.topic and req.topic.strip():
            chunks = self._store.query_chunks(
                query_text=req.topic.strip(),
                top_k=10,
                source_ids=req.source_ids,
                user_id=user_id,
            )
        else:
            chunks = self._store.get_sample_chunks(
                limit=12,
                source_ids=req.source_ids,
                user_id=user_id,
            )

        if not chunks:
            raise ValueError("No indexed content found. Upload a document or add a GitHub repo URL first.")

        context_str, _ = format_context_and_citations(chunks)
        schema_cls, mode_instruction = MODE_CONFIG[req.mode]

        topic_line = f"Focus specifically on topic: {req.topic.strip()}." if req.topic else "Cover the key concepts and implementation details across the provided material."
        prompt = (
            f"You are an expert technical educator and interviewer.\n"
            f"Difficulty level: {req.difficulty}.\n"
            f"Requested count: {req.count} items.\n"
            f"{topic_line}\n"
            f"{mode_instruction}\n"
            f"Base every item strictly on the provided context and set source_ref to the matching source name and location.\n\n"
            f"Context:\n{context_str}"
        )

        client = self._get_client()
        response = client.models.generate_content(
            model=self._settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=schema_cls.model_json_schema(),
                temperature=0.4,
            ),
        )
        parsed = schema_cls.model_validate(json.loads(response.text))
        return {"mode": req.mode, **parsed.model_dump()}
