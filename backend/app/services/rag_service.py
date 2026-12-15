import json
from typing import AsyncGenerator
from google import genai
from google.genai import types

from app.core.config import Settings
from app.models.schemas import ChatMessage, Citation
from app.services.vector_store import VectorStore


def format_context_and_citations(chunks: list[dict]) -> tuple[str, list[Citation]]:
    """Build a numbered context string and deduplicated citation list from retrieved chunks."""
    context_parts: list[str] = []
    citations: list[Citation] = []
    seen: set[tuple[str, str]] = set()

    for idx, item in enumerate(chunks, start=1):
        meta = item["metadata"]
        source_id = meta["source_id"]
        source_name = meta["source_name"]
        source_type = meta["source_type"]
        location = meta["location"]

        context_parts.append(f"[{idx}] Source: {source_name} ({location})\n{item['text']}")
        key = (source_id, location)
        if key not in seen:
            seen.add(key)
            citations.append(
                Citation(
                    source_id=source_id,
                    source_name=source_name,
                    source_type=source_type,
                    location=location,
                )
            )

    return "\n\n---\n\n".join(context_parts), citations


class RagService:
    """Grounded Q&A service using ChromaDB retrieval and Gemini streaming."""

    def __init__(self, settings: Settings, vector_store: VectorStore) -> None:
        self._settings = settings
        self._store = vector_store

    def _get_client(self) -> genai.Client:
        if not self._settings.gemini_api_key:
            raise ValueError("GEMINI_API_KEY is not configured. Add it to backend/.env")
        return genai.Client(api_key=self._settings.gemini_api_key)

    async def stream_answer(
        self,
        question: str,
        source_ids: list[str] | None = None,
        history: list[ChatMessage] | None = None,
        user_id: str | None = None,
    ) -> AsyncGenerator[str, None]:
        """Yield SSE-formatted JSON events for tokens, citations, and completion."""
        chunks = self._store.query_chunks(
            query_text=question,
            top_k=6,
            source_ids=source_ids,
            user_id=user_id,
        )
        if not chunks:
            msg = "No indexed documents or repositories matched your query. Please upload a document or add a GitHub repo URL first."
            yield f"data: {json.dumps({'type': 'token', 'content': msg})}\n\n"
            yield f"data: {json.dumps({'type': 'citations', 'citations': []})}\n\n"
            yield f"data: {json.dumps({'type': 'done'})}\n\n"
            return

        context_str, citations = format_context_and_citations(chunks)
        history_block = ""
        if history:
            recent = history[-6:]
            history_block = "\n".join(f"{m.role.upper()}: {m.content}" for m in recent)
            history_block = f"\nRecent Conversation:\n{history_block}\n"

        system_instruction = (
            "You are a helpful Smart Study & Interview Prep assistant. "
            "Answer the user's question using ONLY the provided context snippets from their uploaded documents and GitHub repositories. "
            "Cite sources inline using [Source Name - Location] where helpful. "
            "If the context does not contain enough information, state clearly what is missing instead of guessing."
        )
        prompt = f"{history_block}\nContext:\n{context_str}\n\nUser Question: {question}"

        try:
            client = self._get_client()
            stream = client.models.generate_content_stream(
                model=self._settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.3,
                ),
            )
            for chunk in stream:
                if chunk.text:
                    yield f"data: {json.dumps({'type': 'token', 'content': chunk.text})}\n\n"

            serialized_citations = [c.model_dump() for c in citations]
            yield f"data: {json.dumps({'type': 'citations', 'citations': serialized_citations})}\n\n"
        except Exception as exc:
            yield f"data: {json.dumps({'type': 'token', 'content': f'Error generating answer: {exc}'})}\n\n"
            yield f"data: {json.dumps({'type': 'citations', 'citations': []})}\n\n"

        yield f"data: {json.dumps({'type': 'done'})}\n\n"
