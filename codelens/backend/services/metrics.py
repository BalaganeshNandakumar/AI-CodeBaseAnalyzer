"""Code metrics calculations for CodeLens."""

from typing import Optional


def calculate_file_complexity(
    loc: int, function_count: int, avg_function_complexity: float
) -> dict:
    """Calculate overall file complexity metrics."""
    # Base complexity from LOC
    loc_score = min(loc / 100, 10)  # Cap at 10

    # Function density
    density_score = min(function_count / 20, 5)  # Cap at 5

    # Average function complexity
    complexity_score = avg_function_complexity

    # Combined score (0-20 scale)
    total_score = loc_score + density_score + complexity_score

    if total_score < 5:
        level = "low"
    elif total_score < 12:
        level = "medium"
    else:
        level = "high"

    return {
        "loc": loc,
        "function_count": function_count,
        "avg_function_complexity": round(avg_function_complexity, 2),
        "total_score": round(total_score, 2),
        "level": level,
    }


def calculate_function_complexity(
    cyclomatic: int, loc: int, param_count: int
) -> dict:
    """Calculate function-level complexity metrics."""
    # Cyclomatic complexity weight
    cyclomatic_score = cyclomatic

    # Lines of code weight
    loc_score = min(loc / 50, 5)

    # Parameter count weight
    param_score = min(param_count / 5, 2)

    total = cyclomatic_score + loc_score + param_score

    if total < 4:
        level = "low"
    elif total < 8:
        level = "medium"
    else:
        level = "high"

    return {
        "cyclomatic": cyclomatic,
        "loc": loc,
        "param_count": param_count,
        "total_score": round(total, 2),
        "level": level,
    }


def calculate_coverage_metrics(
    total_lines: int, covered_lines: Optional[int] = None
) -> dict:
    """Calculate code coverage metrics."""
    if covered_lines is None:
        return {"total_lines": total_lines, "covered_lines": 0, "percentage": 0.0}

    percentage = (covered_lines / total_lines * 100) if total_lines > 0 else 0

    return {
        "total_lines": total_lines,
        "covered_lines": covered_lines,
        "percentage": round(percentage, 2),
    }


def calculate_project_metrics(files: list[dict]) -> dict:
    """Calculate aggregate project-level metrics."""
    if not files:
        return {
            "total_files": 0,
            "total_loc": 0,
            "total_functions": 0,
            "avg_complexity": 0,
            "language_distribution": {},
        }

    total_loc = sum(f.get("loc", 0) for f in files)
    total_functions = sum(len(f.get("functions", [])) for f in files)

    all_complexities = []
    for f in files:
        for fn in f.get("functions", []):
            all_complexities.append(fn.get("complexity", 1))

    avg_complexity = (
        sum(all_complexities) / len(all_complexities) if all_complexities else 1
    )

    # Language distribution
    lang_counts = {}
    for f in files:
        lang = f.get("language", "unknown")
        lang_counts[lang] = lang_counts.get(lang, 0) + 1

    return {
        "total_files": len(files),
        "total_loc": total_loc,
        "total_functions": total_functions,
        "avg_complexity": round(avg_complexity, 2),
        "language_distribution": lang_counts,
    }


def get_complexity_color(level: str) -> str:
    """Get Tailwind color class for complexity level."""
    colors = {
        "low": "text-green-600 bg-green-50 border-green-200",
        "medium": "text-amber-600 bg-amber-50 border-amber-200",
        "high": "text-red-600 bg-red-50 border-red-200",
    }
    return colors.get(level, colors["medium"])


def get_complexity_badge(level: str) -> dict:
    """Get badge configuration for complexity level."""
    badges = {
        "low": {"label": "Low", "color": "green", "description": "Well-structured code"},
        "medium": {
            "label": "Medium",
            "color": "amber",
            "description": "Some complexity, consider refactoring",
        },
        "high": {
            "label": "High",
            "color": "red",
            "description": "High complexity, refactoring recommended",
        },
    }
    return badges.get(level, badges["medium"])
