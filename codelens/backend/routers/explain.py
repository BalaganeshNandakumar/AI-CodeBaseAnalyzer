"""Explain router - SSE streaming for AI explanations."""

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select

from models import File, Project
from services.claude import (
    stream_file_summary,
    stream_function_explanation,
)
from services.cache import get_file_analysis

router = APIRouter(prefix="/explain", tags=["explain"])

# Engine injected from main
engine = None


def set_engine(db_engine):
    """Set the database engine."""
    global engine
    engine = db_engine


async def generate_explanation_stream(file_hash: str, context: str = None):
    """Generate SSE stream for file explanation."""
    db = Session(engine)

    # Get file from database
    file = db.exec(select(File).where(File.hash == file_hash)).first()
    if not file:
        yield "data: [ERROR] File not found\n\n"
        return

    # Get project to access file content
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

    # Stream the explanation
    async for chunk in stream_file_summary(content, file.path, file.language):
        if chunk == "[DONE]":
            yield "data: [DONE]\n\n"
        else:
            yield f"data: {chunk}\n\n"


@router.post("")
async def explain_file(request: dict):
    """Explain a file with SSE streaming."""
    file_hash = request.get("file_hash")
    context = request.get("context")

    if not file_hash:
        raise HTTPException(status_code=400, detail="Missing file_hash")

    return StreamingResponse(
        generate_explanation_stream(file_hash, context),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


async def generate_function_explanation_stream(
    file_hash: str, function_name: str
):
    """Generate SSE stream for function explanation."""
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

    # Find function in parsed data
    cached = get_file_analysis(file_hash)
    functions = cached.get("functions", []) if cached else []

    func = None
    for f in functions:
        if f.get("name") == function_name:
            func = f
            break

    if not func:
        yield f"data: [ERROR] Function '{function_name}' not found\n\n"
        return

    # Extract function body (simplified - just get lines from file)
    lines = content.split("\n")
    start = func.get("start_line", 0)
    end = func.get("end_line", len(lines))
    body = "\n".join(lines[start:end])

    # Stream explanation
    async for chunk in stream_function_explanation(
        func.get("name", function_name),
        func.get("signature", "()"),
        body,
    ):
        if chunk == "[DONE]":
            yield "data: [DONE]\n\n"
        else:
            yield f"data: {chunk}\n\n"


@router.post("/function")
async def explain_function(request: dict):
    """Explain a specific function with SSE streaming."""
    file_hash = request.get("file_hash")
    function_name = request.get("function_name")

    if not file_hash or not function_name:
        raise HTTPException(
            status_code=400, detail="Missing file_hash or function_name"
        )

    return StreamingResponse(
        generate_function_explanation_stream(file_hash, function_name),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )
