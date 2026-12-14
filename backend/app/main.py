from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import get_settings
from app.services.quiz_service import QuizService
from app.services.rag_service import RagService
from app.services.vector_store import VectorStore


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    store = VectorStore(settings=settings)
    app.state.vector_store = store
    app.state.rag_service = RagService(settings=settings, vector_store=store)
    app.state.quiz_service = QuizService(settings=settings, vector_store=store)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Smart Study & Interview Prep Companion API",
        version="1.0.0",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(router)
    return app


app = create_app()
