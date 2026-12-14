from dataclasses import dataclass
import fitz  # PyMuPDF


@dataclass
class ExtractedSection:
    """Extracted text segment with location metadata."""

    text: str
    location: str


def extract_document_sections(filename: str, content: bytes) -> tuple[str, list[ExtractedSection]]:
    """Extract text sections from PDF, Markdown, or plain text bytes.

    Returns (source_type, list_of_sections).
    """
    lower = filename.lower()
    if lower.endswith(".pdf"):
        sections: list[ExtractedSection] = []
        with fitz.open(stream=content, filetype="pdf") as doc:
            for page_idx, page in enumerate(doc, start=1):
                text = page.get_text("text").strip()
                if text:
                    sections.append(ExtractedSection(text=text, location=f"p.{page_idx}"))
        return "pdf", sections

    if lower.endswith((".md", ".markdown", ".txt")):
        decoded = content.decode("utf-8", errors="replace").strip()
        sections = [ExtractedSection(text=decoded, location=filename)] if decoded else []
        return "text", sections

    raise ValueError(f"Unsupported file type for '{filename}'. Supported: .pdf, .md, .txt")
