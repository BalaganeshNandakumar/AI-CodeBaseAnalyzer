"""SQLModel table definitions and Pydantic schemas for CodeLens."""

from datetime import datetime
from enum import Enum
from typing import Optional
from sqlmodel import SQLModel, Field, Relationship
from pydantic import BaseModel


class JobStatus(str, Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"


class ComplexityLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


# ==================== Database Models ====================


class Project(SQLModel, table=True):
    __tablename__ = "projects"

    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    source_type: str  # "github" or "zip"
    source_url: Optional[str] = None
    root_path: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    files: list["File"] = Relationship(back_populates="project")


class File(SQLModel, table=True):
    __tablename__ = "files"

    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: int = Field(foreign_key="projects.id", index=True)
    path: str = Field(index=True)
    hash: str = Field(index=True)  # SHA256 of content
    language: str
    size: int  # bytes
    loc: int  # lines of code
    created_at: datetime = Field(default_factory=datetime.utcnow)

    project: Optional[Project] = Relationship(back_populates="files")
    functions: list["Function"] = Relationship(back_populates="file")
    analysis: Optional["Analysis"] = Relationship(back_populates="file")


class Function(SQLModel, table=True):
    __tablename__ = "functions"

    id: Optional[int] = Field(default=None, primary_key=True)
    file_id: int = Field(foreign_key="files.id", index=True)
    name: str = Field(index=True)
    signature: str
    start_line: int
    end_line: int
    complexity: int
    plain_english: Optional[str] = None
    params: Optional[str] = None  # JSON array of param objects
    returns: Optional[str] = None
    complexity_reason: Optional[str] = None
    potential_issues: Optional[str] = None  # JSON array

    file: Optional[File] = Relationship(back_populates="functions")


class Analysis(SQLModel, table=True):
    __tablename__ = "analyses"

    id: Optional[int] = Field(default=None, primary_key=True)
    file_id: int = Field(foreign_key="files.id", unique=True, index=True)
    summary: str
    purpose: str
    patterns: Optional[str] = None  # JSON array
    complexity: ComplexityLevel
    dependencies: Optional[str] = None  # JSON array
    exports: Optional[str] = None  # JSON array of exported symbols
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    file: Optional[File] = Relationship(back_populates="analysis")


class Job(SQLModel, table=True):
    __tablename__ = "jobs"

    id: Optional[int] = Field(default=None, primary_key=True)
    project_id: Optional[int] = Field(default=None, foreign_key="projects.id")
    status: JobStatus = Field(default=JobStatus.PENDING)
    progress: int = Field(default=0)  # 0-100
    current_file: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = None


# ==================== Request/Response Schemas ====================


class IngestRequest(BaseModel):
    source_type: str  # "github" or "zip"
    value: str  # GitHub URL or base64 encoded zip


class IngestResponse(BaseModel):
    job_id: int


class JobStatusResponse(BaseModel):
    job_id: int
    status: str
    progress: int
    current_file: Optional[str] = None
    project_id: Optional[int] = None


class FileTreeNode(BaseModel):
    name: str
    type: str  # "file" or "directory"
    hash: Optional[str] = None
    loc: Optional[int] = None
    children: Optional[list["FileTreeNode"]] = None


class FileAnalysisResponse(BaseModel):
    hash: str
    path: str
    language: str
    size: int
    loc: int
    summary: Optional[str] = None
    purpose: Optional[str] = None
    patterns: Optional[list[str]] = None
    complexity: Optional[str] = None
    functions: Optional[list[dict]] = None
    imports: Optional[list[str]] = None


class ExplainRequest(BaseModel):
    file_hash: str
    context: Optional[str] = None


class DocsGenerateRequest(BaseModel):
    file_hash: str
    format: str  # "markdown", "html", "json"


class ChatRequest(BaseModel):
    file_hash: str
    history: list[dict]  # [{role, content}]
    message: str


class GraphNode(BaseModel):
    id: str
    type: str  # "file", "function", "class"
    label: str
    file_hash: Optional[str] = None


class GraphEdge(BaseModel):
    source: str
    target: str
    type: str  # "imports", "calls", "defines"


class GraphResponse(BaseModel):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
