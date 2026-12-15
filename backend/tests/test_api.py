import json
from fastapi.testclient import TestClient

from app.api.routes import get_quiz_service, get_rag_service, get_vector_store
from app.main import create_app
from app.models.schemas import SourceInfo


class FakeVectorStore:
    def __init__(self) -> None:
        self.sources: dict[str, SourceInfo] = {}

    def add_chunks(self, chunks) -> int:
        if not chunks:
            return 0
        first = chunks[0]
        self.sources[first.source_id] = SourceInfo(
            source_id=first.source_id,
            source_name=first.source_name,
            source_type=first.source_type,
            chunk_count=len(chunks),
            files_count=len({c.location for c in chunks}),
        )
        return len(chunks)

    def list_sources(self, user_id=None) -> list[SourceInfo]:
        return list(self.sources.values())

    def delete_source(self, source_id: str, user_id=None) -> None:
        self.sources.pop(source_id, None)


class FakeRagService:
    async def stream_answer(self, question: str, source_ids=None, history=None, user_id=None):
        yield f"data: {json.dumps({'type': 'token', 'content': f'Answer for: {question}'})}\n\n"
        yield f"data: {json.dumps({'type': 'citations', 'citations': []})}\n\n"
        yield f"data: {json.dumps({'type': 'done'})}\n\n"


class FakeQuizService:
    def generate_prep(self, req, user_id=None):
        return {
            "mode": req.mode,
            "questions": [
                {
                    "question": "What does FastAPI use for validation?",
                    "options": ["Pydantic", "Jinja2", "SQLAlchemy", "Celery"],
                    "correct_index": 0,
                    "explanation": "FastAPI uses Pydantic models for request and response validation.",
                    "source_ref": "notes.md",
                }
            ],
        }


def make_test_client() -> TestClient:
    app = create_app()
    fake_store = FakeVectorStore()
    fake_rag = FakeRagService()
    fake_quiz = FakeQuizService()

    app.dependency_overrides[get_vector_store] = lambda: fake_store
    app.dependency_overrides[get_rag_service] = lambda: fake_rag
    app.dependency_overrides[get_quiz_service] = lambda: fake_quiz
    return TestClient(app)


def test_health_and_document_upload_flow():
    client = make_test_client()

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}

    upload = client.post(
        "/api/ingest/document",
        files={"file": ("notes.md", b"# FastAPI\nFastAPI uses Pydantic.", "text/markdown")},
    )
    assert upload.status_code == 200
    body = upload.json()
    assert body["source"]["source_name"] == "notes.md"
    assert body["source"]["chunk_count"] == 1

    sources = client.get("/api/sources")
    assert sources.status_code == 200
    assert len(sources.json()) == 1

    source_id = body["source"]["source_id"]
    deleted = client.delete(f"/api/sources/{source_id}")
    assert deleted.status_code == 200
    assert client.get("/api/sources").json() == []


def test_chat_stream_and_generate_prep():
    client = make_test_client()

    chat_resp = client.post("/api/chat", json={"question": "How does auth work?"})
    assert chat_resp.status_code == 200
    assert "Answer for: How does auth work?" in chat_resp.text

    prep_resp = client.post(
        "/api/generate-prep",
        json={"mode": "mcq", "difficulty": "medium", "count": 1},
    )
    assert prep_resp.status_code == 200
    data = prep_resp.json()
    assert data["mode"] == "mcq"
    assert data["questions"][0]["correct_index"] == 0


def test_jwt_roundtrip_and_auth_guard():
    from app.core.config import Settings
    from app.models.schemas import UserProfile
    from app.services.auth_service import create_access_token, decode_access_token

    user = UserProfile(user_id="u_123", email="test@example.com", name="Test User")
    token = create_access_token(user, "test-secret")
    decoded = decode_access_token(token, "test-secret")
    assert decoded.user_id == "u_123"
    assert decoded.email == "test@example.com"

    from app.api.routes import get_settings

    app = create_app()
    app.dependency_overrides[get_settings] = lambda: Settings(
        google_client_id="fake-client-id",
        jwt_secret="test-secret",
    )
    app.dependency_overrides[get_vector_store] = lambda: FakeVectorStore()
    client = TestClient(app)

    assert client.get("/api/sources").status_code == 401
    authed = client.get("/api/sources", headers={"Authorization": f"Bearer {token}"})
    assert authed.status_code == 200
