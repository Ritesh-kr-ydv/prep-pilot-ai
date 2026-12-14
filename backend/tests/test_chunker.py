import pytest
from app.services.chunker import chunk_sections
from app.services.pdf_parser import ExtractedSection


def test_chunk_sections_preserves_metadata_and_overlap():
    long_text = "A" * 1200 + "B" * 1000
    sections = [ExtractedSection(text=long_text, location="p.1")]

    chunks = chunk_sections(
        sections=sections,
        source_id="doc_123",
        source_name="notes.pdf",
        source_type="pdf",
        chunk_size=1000,
        overlap=200,
    )

    assert len(chunks) == 3
    assert all(c.source_id == "doc_123" for c in chunks)
    assert all(c.location == "p.1" for c in chunks)
    assert chunks[0].chunk_id == "doc_123::chunk_0"
    assert chunks[1].chunk_id == "doc_123::chunk_1"
    assert len(chunks[0].text) == 1000


def test_chunk_sections_rejects_invalid_overlap():
    with pytest.raises(ValueError, match="chunk_size must be greater than overlap"):
        chunk_sections(
            sections=[ExtractedSection(text="hello", location="p.1")],
            source_id="s1",
            source_name="a.txt",
            source_type="text",
            chunk_size=100,
            overlap=100,
        )
