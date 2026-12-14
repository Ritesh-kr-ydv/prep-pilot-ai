# PrepPilot — Smart Study & Interview Prep Companion

Upload lecture notes, resumes, or specs (`.pdf`, `.md`, `.txt`) and paste public GitHub repository URLs into a unified RAG knowledge base. Ask grounded questions with source citations, or generate interactive **MCQ Quizzes**, **Flashcards**, and **Technical Mock Interview Questions**.

## Project Structure

```text
prep-companion/
├── backend/    # FastAPI, PyMuPDF, ChromaDB, google-genai
└── frontend/   # React, Vite, Tailwind CSS
```

## Quick Start

### 1. Backend (Python + FastAPI)
```powershell
cd backend
cp .env.example .env
# Add your GEMINI_API_KEY in backend/.env
.\.venv\Scripts\uvicorn app.main:app --reload
```
API runs at `http://127.0.0.1:8000` (Swagger docs at `http://127.0.0.1:8000/docs`).

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm run dev
```
App runs at `http://localhost:5173`.

## Running Tests
```powershell
cd backend
.\.venv\Scripts\pytest -v
```
