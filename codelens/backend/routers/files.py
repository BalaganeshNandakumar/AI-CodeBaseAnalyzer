"""Files router - handles file tree and file analysis."""

from fastapi import APIRouter, HTTPException
from sqlmodel import Session, select

from models import File, FileTreeNode, Project
from services.cache import get_file_analysis, set_file_analysis
from services.parser import parse_file

router = APIRouter(prefix="/files", tags=["files"])

# Engine injected from main
engine = None


def set_engine(db_engine):
    """Set the database engine."""
    global engine
    engine = db_engine


@router.get("/projects/{project_id}/tree")
async def get_project_tree(project_id: int):
    """Get nested file tree for a project."""
    db = Session(engine)

    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    files = db.exec(select(File).where(File.project_id == project_id)).all()

    # Build nested tree structure
    tree = {}

    for file in files:
        parts = file.path.split("/")
        current = tree

        for i, part in enumerate(parts):
            if i == len(parts) - 1:
                # This is the file
                current[part] = {
                    "name": part,
                    "type": "file",
                    "hash": file.hash,
                    "loc": file.loc,
                    "language": file.language,
                }
            else:
                # This is a directory
                if part not in current:
                    current[part] = {"name": part, "type": "directory", "children": {}}
                current = current[part]["children"]

    def convert_to_list(node: dict) -> list:
        """Convert dict tree to list of nodes."""
        result = []
        for key, value in node.items():
            if value["type"] == "file":
                result.append(value)
            else:
                node_copy = {**value}
                node_copy["children"] = convert_to_list(value.get("children", {}))
                result.append(node_copy)
        return sorted(result, key=lambda x: (x["type"] != "directory", x["name"].lower()))

    return convert_to_list(tree)


@router.get("/{file_hash}")
async def get_file_analysis(file_hash: str):
    """Get file analysis by hash (cached)."""
    db = Session(engine)

    # Check cache first
    cached = get_file_analysis(file_hash)
    if cached:
        return cached

    # Find file in database
    file = db.exec(select(File).where(File.hash == file_hash)).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    # Get file content
    project = db.get(Project, file.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    file_path = project.root_path / file.path if hasattr(project.root_path, "__truediv__") else None

    if not file_path:
        file_path = (
            Path(project.root_path) / file.path
            if hasattr(Path, "__truediv__")
            else os.path.join(project.root_path, file.path)
        )

    try:
        if hasattr(file_path, "read_text"):
            content = file_path.read_text(encoding="utf-8")
        else:
            with open(file_path, "r", encoding="utf-8") as f:
                content = f.read()
    except Exception:
        raise HTTPException(status_code=500, detail="Could not read file")

    # Parse file
    parsed = parse_file(content, file.path)

    # Build response
    response = {
        "hash": file.hash,
        "path": file.path,
        "language": file.language,
        "size": file.size,
        "loc": file.loc,
        "functions": parsed["functions"],
        "imports": parsed["imports"],
        "classes": parsed["classes"],
    }

    # Cache the result
    set_file_analysis(file_hash, response)

    return response


@router.get("/{file_hash}/content")
async def get_file_content(file_hash: str):
    """Get raw file content."""
    db = Session(engine)

    file = db.exec(select(File).where(File.hash == file_hash)).first()
    if not file:
        raise HTTPException(status_code=404, detail="File not found")

    project = db.get(Project, file.project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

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
    except Exception:
        raise HTTPException(status_code=500, detail="Could not read file")

    return {"content": content, "path": file.path, "language": file.language}
