from typing import Any
import chromadb
from google import genai

from app.core.config import Settings
from app.models.schemas import SourceInfo
from app.services.chunker import TextChunk


class VectorStore:
    """ChromaDB-backed vector store using Gemini embeddings."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._chroma = chromadb.PersistentClient(path=settings.chroma_dir)
        self._collection = self._chroma.get_or_create_collection(name="prep_companion")
        self._genai_client: genai.Client | None = None

    def _get_genai(self) -> genai.Client:
        if not self._settings.gemini_api_key:
            raise ValueError("GEMINI_API_KEY is not configured. Add it to backend/.env")
        if self._genai_client is None:
            self._genai_client = genai.Client(api_key=self._settings.gemini_api_key)
        return self._genai_client

    def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Embed a batch of texts using the Gemini embedding model."""
        client = self._get_genai()
        embeddings: list[list[float]] = []
        batch_size = 50
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            resp = client.models.embed_content(
                model=self._settings.gemini_embed_model,
                contents=batch,
            )
            for emb in resp.embeddings:
                embeddings.append(list(emb.values))
        return embeddings

    def add_chunks(self, chunks: list[TextChunk]) -> int:
        """Embed and upsert chunks into ChromaDB."""
        if not chunks:
            return 0
        texts = [c.text for c in chunks]
        embeddings = self.embed_texts(texts)
        self._collection.upsert(
            ids=[c.chunk_id for c in chunks],
            documents=texts,
            embeddings=embeddings,
            metadatas=[
                {
                    "source_id": c.source_id,
                    "source_name": c.source_name,
                    "source_type": c.source_type,
                    "location": c.location,
                    "user_id": c.user_id,
                }
                for c in chunks
            ],
        )
        return len(chunks)

    @staticmethod
    def _build_where(user_id: str | None, source_ids: list[str] | None) -> dict[str, Any] | None:
        clauses: list[dict[str, Any]] = []
        if user_id:
            clauses.append({"user_id": user_id})
        if source_ids:
            clauses.append({"source_id": {"$in": source_ids}})
        if not clauses:
            return None
        return clauses[0] if len(clauses) == 1 else {"$and": clauses}

    def query_chunks(
        self,
        query_text: str,
        top_k: int = 6,
        source_ids: list[str] | None = None,
        user_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """Retrieve the most relevant chunks for a query, optionally filtered by user_id and source_ids."""
        total = self._collection.count()
        if total == 0:
            return []

        query_embedding = self.embed_texts([query_text])[0]
        where_filter = self._build_where(user_id, source_ids)
        results = self._collection.query(
            query_embeddings=[query_embedding],
            n_results=min(top_k, total),
            where=where_filter,
            include=["documents", "metadatas", "distances"],
        )

        docs = results.get("documents", [[]])[0]
        metas = results.get("metadatas", [[]])[0]
        distances = results.get("distances", [[]])[0]

        items: list[dict[str, Any]] = []
        for doc, meta, dist in zip(docs, metas, distances):
            items.append({"text": doc, "metadata": meta, "distance": dist})
        return items

    def get_sample_chunks(
        self,
        limit: int = 12,
        source_ids: list[str] | None = None,
        user_id: str | None = None,
    ) -> list[dict[str, Any]]:
        """Fetch stored chunks directly (useful when generating general quizzes without a topic)."""
        where_filter = self._build_where(user_id, source_ids)
        results = self._collection.get(
            where=where_filter,
            limit=limit,
            include=["documents", "metadatas"],
        )
        docs = results.get("documents") or []
        metas = results.get("metadatas") or []
        return [{"text": d, "metadata": m} for d, m in zip(docs, metas)]

    def list_sources(self, user_id: str | None = None) -> list[SourceInfo]:
        """Aggregate indexed chunks into unique source summaries."""
        where_filter = {"user_id": user_id} if user_id else None
        results = self._collection.get(where=where_filter, include=["metadatas"])
        metas = results.get("metadatas") or []
        grouped: dict[str, dict[str, Any]] = {}
        for meta in metas:
            sid = meta["source_id"]
            if sid not in grouped:
                grouped[sid] = {
                    "source_id": sid,
                    "source_name": meta["source_name"],
                    "source_type": meta["source_type"],
                    "chunk_count": 0,
                    "locations": set(),
                }
            grouped[sid]["chunk_count"] += 1
            grouped[sid]["locations"].add(meta["location"])

        return [
            SourceInfo(
                source_id=g["source_id"],
                source_name=g["source_name"],
                source_type=g["source_type"],
                chunk_count=g["chunk_count"],
                files_count=len(g["locations"]),
            )
            for g in grouped.values()
        ]

    def delete_source(self, source_id: str, user_id: str | None = None) -> None:
        """Delete all chunks belonging to a source_id (scoped to user_id when provided)."""
        where_filter = self._build_where(user_id, [source_id])
        self._collection.delete(where=where_filter)
