"""Docs router - SSE streaming for documentation generation."""

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select

from models import File, Project
from services.claude import stream_docs_generation

router = APIRouter(prefix="/docs", tags=["docs"])

# Engine injected from main
engine = None


def set_engine(db_engine):
    """Set the database engine."""
    global engine
    engine = db_engine


async def generate_docs_stream(file_hash: str, output_format: str = "markdown"):
    """Generate SSE stream for documentation."""
    db = Session(engine)

    # Get file
    file = db.exec(select(File).where(File.hash == file_hash)).first()
    if not file:
        yield "data: [ERROR] File not found\n\n"
        return

    # Get project
    project = db.get(Project, file.project_id)
    if not project:
        yield "data: [ERROR] Project not found\n\n"
        return

    # Read file content
    from pathlib import Path

    file_path = (
        Path(project.root_path) / file.path
        if isinstance(project.root_path, str)
        else project.root_path / file.path
    )

    try:
        if hasattr(file_path, "read_text"):
            content = file_path.read_text(encoding="utf-8")
        else:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
    except Exception as e:
        yield f"data: [ERROR] Could not read file: {str(e)}\n\n"
        return

    # Stream documentation generation
    async for chunk in stream_docs_generation(content, file.path):
        if chunk == "[DONE]":
            yield "data: [DONE]\n\n"
        else:
            yield f"data: {chunk}\n\n"


@router.post("/generate")
async def generate_docs(request: dict):
    """Generate documentation for a file with SSE streaming."""
    file_hash = request.get("file_hash")
    output_format = request.get("format", "markdown")

    if not file_hash:
        raise HTTPException(status_code=400, detail="Missing file_hash")

    if output_format not in ("markdown", "html", "json"):
        raise HTTPException(
            status_code=400, detail="Format must be 'markdown', 'html', or 'json'"
        )

    return StreamingResponse(
        generate_docs_stream(file_hash, output_format),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
