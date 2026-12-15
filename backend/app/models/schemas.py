from typing import Literal
from pydantic import BaseModel, Field, HttpUrl


class SourceInfo(BaseModel):
    """Metadata summary for an indexed document or GitHub repository."""

    source_id: str
    source_name: str
    source_type: Literal["pdf", "text", "github"]
    chunk_count: int
    files_count: int = 1


class IngestResponse(BaseModel):
    """Response returned after ingesting a document or GitHub repository."""

    source: SourceInfo
    message: str


class IngestGitHubRequest(BaseModel):
    """Request body for indexing a public GitHub repository."""

    repo_url: HttpUrl
    branch: str | None = None
    max_files: int = Field(default=40, ge=1, le=100)


class ChatMessage(BaseModel):
    """Single message in chat history."""

    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    """Request body for RAG Q&A chat."""

    question: str = Field(..., min_length=1, max_length=4000)
    source_ids: list[str] | None = None
    history: list[ChatMessage] = Field(default_factory=list)


class Citation(BaseModel):
    """Source reference backing an answer or generated question."""

    source_id: str
    source_name: str
    source_type: Literal["pdf", "text", "github"]
    location: str


class GeneratePrepRequest(BaseModel):
    """Request body for generating quizzes, flashcards, or mock interviews."""

    mode: Literal["mcq", "flashcard", "interview"]
    topic: str | None = None
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    count: int = Field(default=5, ge=1, le=15)
    source_ids: list[str] | None = None


class QuizQuestion(BaseModel):
    """Structured multiple-choice question."""

    question: str
    options: list[str] = Field(..., min_length=4, max_length=4)
    correct_index: int = Field(..., ge=0, le=3)
    explanation: str
    source_ref: str


class QuizResponse(BaseModel):
    """Structured output wrapper for MCQ generation."""

    questions: list[QuizQuestion]


class Flashcard(BaseModel):
    """Structured study flashcard."""

    front: str
    back: str
    source_ref: str


class FlashcardResponse(BaseModel):
    """Structured output wrapper for flashcard generation."""

    cards: list[Flashcard]


class InterviewQuestion(BaseModel):
    """Structured technical mock interview question."""

    question: str
    category: str
    expected_key_points: list[str]
    follow_up: str
    source_ref: str


class InterviewResponse(BaseModel):
    """Structured output wrapper for mock interview generation."""

    questions: list[InterviewQuestion]


class GoogleAuthRequest(BaseModel):
    """Google ID token credential sent from @react-oauth/google."""

    credential: str = Field(..., min_length=10)


class UserProfile(BaseModel):
    """Authenticated user identity."""

    user_id: str
    email: str
    name: str
    picture: str | None = None


class AuthResponse(BaseModel):
    """JWT + user profile returned after Google sign-in."""

    access_token: str
    user: UserProfile
