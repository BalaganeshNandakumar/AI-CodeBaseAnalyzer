"""Graph router - dependency graph for project visualization."""

from fastapi import APIRouter, HTTPException
from sqlmodel import Session, select

from models import File, Function, GraphEdge, GraphNode, Project

router = APIRouter(prefix="/graph", tags=["graph"])

# Engine injected from main
engine = None


def set_engine(db_engine):
    """Set the database engine."""
    global engine
    engine = db_engine


@router.get("/{project_id}")
async def get_project_graph(project_id: int):
    """Get dependency graph for a project."""
    db = Session(engine)

    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    files = db.exec(select(File).where(File.project_id == project_id)).all()
    functions = db.exec(
        select(Function).join(File).where(File.project_id == project_id)
    ).all()

    nodes = []
    edges = []

    # Create file nodes
    for file in files:
        nodes.append(
            GraphNode(
                id=f"file:{file.hash}",
                type="file",
                label=file.path.split("/")[-1],
                file_hash=file.hash,
            )
        )

    # Create function nodes
    for func in functions:
        file = db.get(File, func.file_id)
        if file:
            nodes.append(
                GraphNode(
                    id=f"function:{func.id}",
                    type="function",
                    label=func.name,
                    file_hash=file.hash,
                )
            )

            # Edge: function -> file (defined in)
            edges.append(
                GraphEdge(
                    source=f"function:{func.id}",
                    target=f"file:{file.hash}",
                    type="defined_in",
                )
            )

    # Create import edges (simplified - based on import statements in file content)
    # In a real implementation, you'd parse actual imports from the AST
    file_imports = {}
    for file in files:
        # This would be populated from parsed imports
        # For now, we'll skip this as it requires file content parsing
        pass

    return {"nodes": nodes, "edges": edges}


@router.get("/{project_id}/summary")
async def get_project_summary(project_id: int):
    """Get project summary statistics."""
    db = Session(engine)

    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    files = db.exec(select(File).where(File.project_id == project_id)).all()
    functions = db.exec(
        select(Function).join(File).where(File.project_id == project_id)
    ).all()

    total_loc = sum(f.loc for f in files)
    total_functions = len(functions)

    # Complexity distribution
    complexity_dist = {"low": 0, "medium": 0, "high": 0}
    for func in functions:
        if func.complexity < 5:
            complexity_dist["low"] += 1
        elif func.complexity < 10:
            complexity_dist["medium"] += 1
        else:
            complexity_dist["high"] += 1

    # Language distribution
    lang_dist = {}
    for file in files:
        lang_dist[file.language] = lang_dist.get(file.language, 0) + 1

    return {
        "project_id": project_id,
        "name": project.name,
        "total_files": len(files),
        "total_loc": total_loc,
        "total_functions": total_functions,
        "avg_complexity": (
            sum(f.complexity for f in functions) / len(functions)
            if functions
            else 0
        ),
        "complexity_distribution": complexity_dist,
        "language_distribution": lang_dist,
    }
