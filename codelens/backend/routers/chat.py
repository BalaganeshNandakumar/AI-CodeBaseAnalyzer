"""Chat router - SSE streaming for AI chat conversations."""

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from sqlmodel import Session, select

from models import File, Project
from services.claude import stream_chat_response
from services.cache import append_chat_message, get_chat_history

router = APIRouter(prefix="/chat", tags=["chat"])

# Engine injected from main
engine = None


def set_engine(db_engine):
    """Set the database engine."""
    global engine
    engine = db_engine


async def generate_chat_stream(file_hash: str, history: list, message: str):
    """Generate SSE stream for chat response."""
    db = Session(engine)

    # Get file for context
    file = db.exec(select(File).where(File.hash == file_hash)).first()
    if not file:
        yield "data: [ERROR] File not found\n\n"
        return

    # Get project
    project = db.get(Project, file.project_id)
    if not project:
        yield "data: [ERROR] Project not found\n\n"
        return

    # Read file content for context
    from pathlib import Path

    file_path = (
        Path(project.root_path) / file.path
        if isinstance(project.root_path, str)
        else project.root_path / file.path
    )

    context = None
    try:
        if hasattr(file_path, "read_text"):
            content = file_path.read_text(encoding="utf-8")
            context = f"File: {file.path}\nLanguage: {file.language}\n\n{content[:3000]}"
        else:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
                context = f"File: {file.path}\nLanguage: {file.language}\n\n{content[:3000]}"
    except Exception:
        pass

    # Append user message to history
    append_chat_message(file_hash, "user", message)

    # Stream chat response
    full_response = ""
    async for chunk in stream_chat_response(history, message, context):
        if chunk == "[DONE]":
            yield "data: [DONE]\n\n"
        else:
            full_response += chunk
            yield f"data: {chunk}\n\n"

    # Append assistant response to history
    append_chat_message(file_hash, "assistant", full_response)


@router.post("")
async def chat(request: dict):
    """Chat about a file with SSE streaming."""
    file_hash = request.get("file_hash")
    history = request.get("history", [])
    message = request.get("message")

    if not file_hash or not message:
        raise HTTPException(status_code=400, detail="Missing file_hash or message")

    return StreamingResponse(
        generate_chat_stream(file_hash, history, message),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        },
    )


@router.get("/{file_hash}/history")
async def get_chat_history_endpoint(file_hash: str):
    """Get chat history for a file."""
    history = get_chat_history(file_hash)
    return {"history": history}


@router.delete("/{file_hash}/history")
async def clear_chat_history(file_hash: str):
    """Clear chat history for a file."""
    from services.cache import set_chat_history

    set_chat_history(file_hash, [])
    return {"message": "Chat history cleared"}
