"""tree-sitter AST extraction and analysis."""

import hashlib
from typing import Optional

try:
    import tree_sitter_python as tspython
    import tree_sitter_typescript as tstypescript
    from tree_sitter import Language, Parser

    PY_LANGUAGE = Language(tspython.language())
    TS_LANGUAGE = Language(tstypescript.language_typescript())
    TREE_SITTER_AVAILABLE = True
except ImportError:
    TREE_SITTER_AVAILABLE = False
    PY_LANGUAGE = None
    TS_LANGUAGE = None


def compute_hash(content: str) -> str:
    """Compute SHA256 hash of file content."""
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


def detect_language(filename: str, content: str) -> str:
    """Detect programming language from filename and content."""
    ext_map = {
        ".py": "python",
        ".ts": "typescript",
        ".tsx": "typescript",
        ".js": "javascript",
        ".jsx": "javascript",
        ".go": "go",
        ".rs": "rust",
        ".java": "java",
        ".cpp": "cpp",
        ".c": "c",
        ".h": "c",
        ".rb": "ruby",
        ".php": "php",
        ".swift": "swift",
        ".kt": "kotlin",
        ".scala": "scala",
        ".ex": "elixir",
        ".erl": "erlang",
        ".clj": "clojure",
        ".fs": "fsharp",
        ".ml": "ocaml",
        ".hs": "haskell",
        ".r": "r",
        ".R": "r",
        ".sql": "sql",
        ".sh": "bash",
        ".bash": "bash",
        ".zsh": "bash",
        ".yaml": "yaml",
        ".yml": "yaml",
        ".json": "json",
        ".toml": "toml",
        ".md": "markdown",
        ".html": "html",
        ".css": "css",
        ".scss": "scss",
        ".vue": "vue",
        ".svelte": "svelte",
    }

    import os

    _, ext = os.path.splitext(filename)
    return ext_map.get(ext.lower(), "plaintext")


def count_lines(content: str) -> int:
    """Count non-empty, non-comment lines of code."""
    lines = content.split("\n")
    loc = 0
    in_multiline_comment = False

    for line in lines:
        stripped = line.strip()

        # Skip empty lines
        if not stripped:
            continue

        # Handle multi-line comments
        if in_multiline_comment:
            if "*/" in stripped:
                in_multiline_comment = False
            continue

        if "/*" in stripped and "*/" not in stripped:
            in_multiline_comment = True
            continue

        # Skip single-line comments
        if stripped.startswith(("#", "//", "--", ";")):
            continue

        loc += 1

    return loc


def cyclomatic_complexity(node) -> int:
    """Calculate cyclomatic complexity for a code node."""
    if not TREE_SITTER_AVAILABLE:
        return 1

    count = 1
    decision_types = {
        "if_statement",
        "elif_clause",
        "for_statement",
        "while_statement",
        "except_clause",
        "boolean_operator",
        "conditional_expression",
        "match_statement",
        "case_clause",
    }

    def traverse(n):
        nonlocal count
        if n.type in decision_types:
            count += 1
        for child in n.children:
            traverse(child)

    traverse(node)
    return min(count, 50)  # Cap at 50


def extract_functions_python(source: str, tree) -> list[dict]:
    """Extract function definitions from Python AST."""
    results = []

    def traverse(node):
        if node.type in ("function_definition", "decorated_definition"):
            name_node = node.child_by_field_name("name")
            params_node = node.child_by_field_name("parameters")

            if name_node:
                name = name_node.text.decode("utf-8")
                signature = params_node.text.decode("utf-8") if params_node else "()"

                # Get function body for complexity calculation
                body = node.child_by_field_name("body")
                complexity = cyclomatic_complexity(body) if body else 1

                results.append(
                    {
                        "name": name,
                        "signature": signature,
                        "start_line": node.start_point[0],
                        "end_line": node.end_point[0],
                        "complexity": complexity,
                        "language": "python",
                    }
                )

        for child in node.children:
            traverse(child)

    traverse(tree.root_node)
    return results


def extract_functions_typescript(source: str, tree) -> list[dict]:
    """Extract function definitions from TypeScript AST."""
    results = []

    def traverse(node):
        if node.type in (
            "function_declaration",
            "arrow_function",
            "method_definition",
            "generator_function_declaration",
        ):
            name_node = node.child_by_field_name("name")
            params_node = node.child_by_field_name("parameters")

            if name_node:
                name = name_node.text.decode("utf-8")
                signature = params_node.text.decode("utf-8") if params_node else "()"

                complexity = cyclomatic_complexity(node)

                results.append(
                    {
                        "name": name,
                        "signature": signature,
                        "start_line": node.start_point[0],
                        "end_line": node.end_point[0],
                        "complexity": complexity,
                        "language": "typescript",
                    }
                )

        for child in node.children:
            traverse(child)

    traverse(tree.root_node)
    return results


def extract_functions(source: str, language: str) -> list[dict]:
    """Extract function definitions from source code."""
    if not TREE_SITTER_AVAILABLE:
        return []

    if language == "python":
        lang = PY_LANGUAGE
        extractor = extract_functions_python
    elif language in ("typescript", "tsx", "javascript", "jsx"):
        lang = TS_LANGUAGE
        extractor = extract_functions_typescript
    else:
        return []

    if not lang:
        return []

    try:
        parser = Parser(lang)
        tree = parser.parse(bytes(source, "utf-8"))
        return extractor(source, tree)
    except Exception:
        return []


def extract_imports(source: str, language: str) -> list[str]:
    """Extract import statements from source code."""
    imports = []

    if language == "python":
        for line in source.split("\n"):
            stripped = line.strip()
            if stripped.startswith("import ") or stripped.startswith("from "):
                imports.append(stripped)

    elif language in ("typescript", "javascript"):
        for line in source.split("\n"):
            stripped = line.strip()
            if stripped.startswith("import ") or stripped.startswith("export "):
                imports.append(stripped)

    return imports


def extract_classes(source: str, language: str) -> list[dict]:
    """Extract class definitions from source code."""
    if not TREE_SITTER_AVAILABLE:
        return []

    if language == "python":
        lang = PY_LANGUAGE
    elif language in ("typescript", "javascript"):
        lang = TS_LANGUAGE
    else:
        return []

    if not lang:
        return []

    results = []

    try:
        parser = Parser(lang)
        tree = parser.parse(bytes(source, "utf-8"))

        def traverse(node):
            if node.type in ("class_definition", "class_declaration"):
                name_node = node.child_by_field_name("name")
                if name_node:
                    results.append(
                        {
                            "name": name_node.text.decode("utf-8"),
                            "start_line": node.start_point[0],
                            "end_line": node.end_point[0],
                        }
                    )
            for child in node.children:
                traverse(child)

        traverse(tree.root_node)
    except Exception:
        pass

    return results


def parse_file(content: str, filename: str) -> dict:
    """Parse a file and extract all metadata."""
    language = detect_language(filename, content)
    file_hash = compute_hash(content)
    loc = count_lines(content)
    functions = extract_functions(content, language)
    imports = extract_imports(content, language)
    classes = extract_classes(content, language)

    return {
        "hash": file_hash,
        "language": language,
        "loc": loc,
        "size": len(content.encode("utf-8")),
        "functions": functions,
        "imports": imports,
        "classes": classes,
    }
