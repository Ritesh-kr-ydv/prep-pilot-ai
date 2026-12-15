from dataclasses import dataclass

from app.services.pdf_parser import ExtractedSection


@dataclass
class TextChunk:
    """Chunk of text with full provenance metadata for vector indexing."""

    chunk_id: str
    text: str
    source_id: str
    source_name: str
    source_type: str
    location: str
    user_id: str = "guest"


def chunk_sections(
    sections: list[ExtractedSection],
    source_id: str,
    source_name: str,
    source_type: str,
    chunk_size: int = 1000,
    overlap: int = 150,
    user_id: str = "guest",
) -> list[TextChunk]:
    """Split extracted sections into overlapping chunks while preserving metadata."""
    if chunk_size <= overlap:
        raise ValueError("chunk_size must be greater than overlap")

    chunks: list[TextChunk] = []
    step = chunk_size - overlap
    counter = 0

    for section in sections:
        text = section.text.strip()
        if not text:
            continue

        if len(text) <= chunk_size:
            chunks.append(
                TextChunk(
                    chunk_id=f"{source_id}::chunk_{counter}",
                    text=text,
                    source_id=source_id,
                    source_name=source_name,
                    source_type=source_type,
                    location=section.location,
                    user_id=user_id,
                )
            )
            counter += 1
            continue

        start = 0
        while start < len(text):
            end = min(start + chunk_size, len(text))
            piece = text[start:end].strip()
            if piece:
                chunks.append(
                    TextChunk(
                        chunk_id=f"{source_id}::chunk_{counter}",
                        text=piece,
                        source_id=source_id,
                        source_name=source_name,
                        source_type=source_type,
                        location=section.location,
                        user_id=user_id,
                    )
                )
                counter += 1
            if end == len(text):
                break
            start += step

    return chunks
