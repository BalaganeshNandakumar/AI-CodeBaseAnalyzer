"""Ingest router - handles GitHub clone and ZIP upload."""

import os
import shutil
import zipfile
from datetime import datetime
from pathlib import Path

import git
from fastapi import APIRouter, BackgroundTasks, HTTPException
from sqlmodel import Session, select

from models import File, Job, JobStatus, Project
from services.parser import parse_file

router = APIRouter(prefix="/ingest", tags=["ingest"])

DATA_DIR = Path(__file__).parent.parent / "data"
DATA_DIR.mkdir(exist_ok=True)


def process_ingest_job(job_id: int, source_type: str, value: str):
    """Background task to process ingest job."""
    db = Session(engine)

    try:
        job = db.get(Job, job_id)
        if not job:
            return

        job.status = JobStatus.IN_PROGRESS
        db.add(job)
        db.commit()

        if source_type == "github":
            # Clone GitHub repository
            repo_name = value.rstrip("/").split("/")[-1].replace(".git", "")
            repo_path = DATA_DIR / "repos" / repo_name
            repo_path.parent.mkdir(exist_ok=True)

            try:
                git.Repo.clone_from(value, repo_path)
            except Exception as e:
                job.status = JobStatus.FAILED
                job.error_message = f"Failed to clone repo: {str(e)}"
                db.add(job)
                db.commit()
                return

            project = Project(
                name=repo_name,
                source_type="github",
                source_url=value,
                root_path=str(repo_path),
            )

        elif source_type == "zip":
            # Handle ZIP upload (value is path to extracted folder)
            repo_path = Path(value)
            project = Project(
                name=repo_path.name,
                source_type="zip",
                root_path=str(repo_path),
            )
        else:
            job.status = JobStatus.FAILED
            job.error_message = f"Unknown source type: {source_type}"
            db.add(job)
            db.commit()
            return

        db.add(project)
        db.commit()
        db.refresh(project)

        job.project_id = project.id
        db.add(job)
        db.commit()

        # Parse all files in the project
        extensions = {
            ".py",
            ".ts",
            ".tsx",
            ".js",
            ".jsx",
            ".go",
            ".rs",
            ".java",
            ".cpp",
            ".c",
            ".h",
            ".rb",
            ".php",
            ".swift",
            ".kt",
            ".scala",
            ".vue",
            ".svelte",
        }

        files_processed = 0
        total_files = 0

        # Count total files first
        for root, _, files in os.walk(repo_path):
            for file in files:
                if any(file.endswith(ext) for ext in extensions):
                    total_files += 1

        # Process files
        for root, _, files in os.walk(repo_path):
            for file in files:
                if not any(file.endswith(ext) for ext in extensions):
                    continue

                file_path = Path(root) / file
                job.current_file = str(file_path.relative_to(repo_path))
                job.progress = int((files_processed / max(total_files, 1)) * 100)
                db.add(job)
                db.commit()

                try:
                    content = file_path.read_text(encoding="utf-8")

                    # Skip large files (>500KB)
                    if len(content) > 500_000:
                        files_processed += 1
                        continue

                    parsed = parse_file(content, file)

                    db_file = File(
                        project_id=project.id,
                        path=str(file_path.relative_to(repo_path)),
                        hash=parsed["hash"],
                        language=parsed["language"],
                        size=parsed["size"],
                        loc=parsed["loc"],
                    )
                    db.add(db_file)
                    db.commit()

                    files_processed += 1

                except Exception:
                    # Skip files that can't be parsed
                    files_processed += 1
                    continue

        # Mark job as completed
        job.status = JobStatus.COMPLETED
        job.progress = 100
        job.completed_at = datetime.utcnow()
        job.current_file = None
        db.add(job)
        db.commit()

        # Update project timestamp
        project.updated_at = datetime.utcnow()
        db.add(project)
        db.commit()

    except Exception as e:
        job.status = JobStatus.FAILED
        job.error_message = str(e)
        job.completed_at = datetime.utcnow()
        db.add(job)
        db.commit()


@router.post("", response_model=dict)
async def ingest(
    request: dict,
    background_tasks: BackgroundTasks,
):
    """Ingest a codebase from GitHub or ZIP."""
    source_type = request.get("source_type")
    value = request.get("value")

    if not source_type or not value:
        raise HTTPException(status_code=400, detail="Missing source_type or value")

    # Create job record
    job = Job(status=JobStatus.PENDING)
    db = Session(engine)
    db.add(job)
    db.commit()
    db.refresh(job)

    # Start background processing
    background_tasks.add_task(process_ingest_job, job.id, source_type, value)

    return {"job_id": job.id}


@router.get("/{job_id}")
async def get_job_status(job_id: int):
    """Get job status."""
    db = Session(engine)
    job = db.get(Job, job_id)

    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    return {
        "job_id": job.id,
        "status": job.status.value,
        "progress": job.progress,
        "current_file": job.current_file,
        "project_id": job.project_id,
        "error_message": job.error_message,
    }


# Need to import engine from main
engine = None


def set_engine(db_engine):
    """Set the database engine (called from main.py)."""
    global engine
    engine = db_engine
