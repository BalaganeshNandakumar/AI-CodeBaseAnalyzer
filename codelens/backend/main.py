"""CodeLens Backend - FastAPI application."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import SQLModel, create_engine

from models import Project, File, Function, Analysis, Job
from routers import ingest, files, explain, docs, graph, chat

# Database setup
DATA_DIR = Path(__file__).parent / "data"
DATA_DIR.mkdir(exist_ok=True)

DATABASE_URL = f"sqlite:///{DATA_DIR}/codelens.db"
engine = create_engine(DATABASE_URL, echo=False)


def create_db_and_tables():
    """Create database tables."""
    SQLModel.metadata.create_all(engine)


# Inject engine into routers
ingest.set_engine(engine)
files.set_engine(engine)
explain.set_engine(engine)
docs.set_engine(engine)
graph.set_engine(engine)
chat.set_engine(engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    # Startup
    create_db_and_tables()
    print("CodeLens backend started")
    yield
    # Shutdown
    print("CodeLens backend shutting down")


app = FastAPI(title="CodeLens API", version="1.0.0", lifespan=lifespan)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(ingest.router, prefix="/api")
app.include_router(files.router, prefix="/api")
app.include_router(explain.router, prefix="/api")
app.include_router(docs.router, prefix="/api")
app.include_router(graph.router, prefix="/api")
app.include_router(chat.router, prefix="/api")


@app.get("/")
async def root():
    """Health check endpoint."""
    return {"status": "ok", "service": "CodeLens API"}


@app.get("/api/health")
async def health():
    """API health check."""
    return {"status": "healthy"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
