import uuid
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse

from app.core.config import Settings, get_settings
from app.models.schemas import (
    ChatRequest,
    GeneratePrepRequest,
    IngestGitHubRequest,
    IngestResponse,
    SourceInfo,
)
from app.services.chunker import chunk_sections
from app.services.github_fetcher import fetch_github_repo_sections
from app.services.pdf_parser import extract_document_sections
from app.services.quiz_service import QuizService
from app.services.rag_service import RagService
from app.services.vector_store import VectorStore

router = APIRouter(prefix="/api", tags=["prep-companion"])


def get_vector_store(request: Request) -> VectorStore:
    return request.app.state.vector_store


def get_rag_service(request: Request) -> RagService:
    return request.app.state.rag_service


def get_quiz_service(request: Request) -> QuizService:
    return request.app.state.quiz_service


@router.get("/health")
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/sources", response_model=list[SourceInfo])
def list_sources(store: VectorStore = Depends(get_vector_store)) -> list[SourceInfo]:
    return store.list_sources()


@router.delete("/sources/{source_id}")
def delete_source(source_id: str, store: VectorStore = Depends(get_vector_store)) -> dict[str, str]:
    store.delete_source(source_id)
    return {"status": "deleted", "source_id": source_id}


@router.post("/ingest/document", response_model=IngestResponse)
async def ingest_document(
    file: UploadFile = File(...),
    store: VectorStore = Depends(get_vector_store),
) -> IngestResponse:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    try:
        source_type, sections = extract_document_sections(file.filename, content)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if not sections:
        raise HTTPException(status_code=400, detail="No readable text found in the uploaded file")

    source_id = f"doc_{uuid.uuid4().hex[:10]}"
    chunks = chunk_sections(
        sections=sections,
        source_id=source_id,
        source_name=file.filename,
        source_type=source_type,
    )
    try:
        chunk_count = store.add_chunks(chunks)
    except ValueError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    source = SourceInfo(
        source_id=source_id,
        source_name=file.filename,
        source_type=source_type,
        chunk_count=chunk_count,
        files_count=len(sections),
    )
    return IngestResponse(source=source, message=f"Indexed {chunk_count} chunks from {file.filename}")


@router.post("/ingest/github", response_model=IngestResponse)
async def ingest_github(
    payload: IngestGitHubRequest,
    store: VectorStore = Depends(get_vector_store),
    settings: Settings = Depends(get_settings),
) -> IngestResponse:
    try:
        repo_label, sections = await fetch_github_repo_sections(
            repo_url=str(payload.repo_url),
            branch=payload.branch,
            max_files=payload.max_files,
            github_token=settings.github_token,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to fetch GitHub repository: {exc}") from exc

    source_id = f"gh_{uuid.uuid4().hex[:10]}"
    chunks = chunk_sections(
        sections=sections,
        source_id=source_id,
        source_name=repo_label,
        source_type="github",
    )
    try:
        chunk_count = store.add_chunks(chunks)
    except ValueError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    source = SourceInfo(
        source_id=source_id,
        source_name=repo_label,
        source_type="github",
        chunk_count=chunk_count,
        files_count=len(sections),
    )
    return IngestResponse(
        source=source,
        message=f"Indexed {len(sections)} files ({chunk_count} chunks) from {repo_label}",
    )


@router.post("/chat")
async def chat_endpoint(
    payload: ChatRequest,
    rag: RagService = Depends(get_rag_service),
) -> StreamingResponse:
    return StreamingResponse(
        rag.stream_answer(
            question=payload.question,
            source_ids=payload.source_ids,
            history=payload.history,
        ),
        media_type="text/event-stream",
    )


@router.post("/generate-prep")
def generate_prep(
    payload: GeneratePrepRequest,
    quiz_service: QuizService = Depends(get_quiz_service),
) -> dict:
    try:
        return quiz_service.generate_prep(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Failed to generate study material: {exc}") from exc
