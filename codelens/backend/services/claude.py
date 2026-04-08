"""Anthropic Claude API wrapper with prompt templates and streaming."""

import os
from typing import AsyncGenerator, Optional

from anthropic import AsyncAnthropic
from dotenv import load_dotenv

load_dotenv()

# Initialize Claude client
claude_client = AsyncAnthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))

EXPLAIN_SYSTEM_PROMPT = """
You are a senior software engineer analyzing code for a developer tool.
Be precise, technical, and concise. Never use filler phrases.

Respond in valid JSON format only. No markdown, no code blocks, no explanations outside JSON.
"""

FILE_SUMMARY_PROMPT = """
Analyze this {language} file named '{filename}'. Respond in JSON:
{{
  "summary": "2-3 sentence description of what this file does",
  "purpose": "what architectural role it plays",
  "patterns": ["list", "of", "notable", "patterns"],
  "complexity": "low | medium | high"
}}

Source:
{source}
"""

FUNCTION_EXPLAIN_PROMPT = """
Explain this function. Respond in JSON:
{{
  "plain_english": "one sentence: what does it do?",
  "params": [{{"name": "...", "description": "..."}}],
  "returns": "what it returns",
  "complexity": "low | medium | high",
  "complexity_reason": "one sentence justification",
  "potential_issues": ["list any bugs or edge cases"]
}}

Function: {name}{sig}
Body:
{body}
"""

DOCS_GEN_PROMPT = """
Generate complete Markdown documentation for '{filename}'.
Include:
- ## Overview (2-3 sentences)
- ## Exported symbols (each with signature, params table, return, example)
- ## Dependencies
- ## Usage example

Source:
{source}
"""

CHAT_SYSTEM_PROMPT = """
You are a helpful coding assistant. Answer questions about code clearly and concisely.
Be technical but approachable. Use code blocks when showing examples.
"""


async def stream_file_summary(
    source: str, filename: str, language: str
) -> AsyncGenerator[str, None]:
    """Stream a file summary analysis from Claude."""
    prompt = FILE_SUMMARY_PROMPT.format(
        filename=filename, language=language, source=source[:4000]
    )

    try:
        async with claude_client.messages.stream(
            model="claude-sonnet-4-20250514",
            max_tokens=1024,
            system=EXPLAIN_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            async for text in stream.text_stream:
                yield text
        yield "[DONE]"
    except Exception as e:
        yield f"[ERROR] {str(e)}"


async def stream_function_explanation(
    name: str, sig: str, body: str
) -> AsyncGenerator[str, None]:
    """Stream a function explanation from Claude."""
    prompt = FUNCTION_EXPLAIN_PROMPT.format(
        name=name, sig=sig, body=body[:2000]
    )

    try:
        async with claude_client.messages.stream(
            model="claude-sonnet-4-20250514",
            max_tokens=1024,
            system=EXPLAIN_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            async for text in stream.text_stream:
                yield text
        yield "[DONE]"
    except Exception as e:
        yield f"[ERROR] {str(e)}"


async def stream_docs_generation(
    source: str, filename: str
) -> AsyncGenerator[str, None]:
    """Stream generated documentation from Claude."""
    prompt = DOCS_GEN_PROMPT.format(filename=filename, source=source)

    try:
        async with claude_client.messages.stream(
            model="claude-sonnet-4-20250514",
            max_tokens=4096,
            system=EXPLAIN_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        ) as stream:
            async for text in stream.text_stream:
                yield text
        yield "[DONE]"
    except Exception as e:
        yield f"[ERROR] {str(e)}"


async def stream_chat_response(
    history: list[dict], message: str, context: Optional[str] = None
) -> AsyncGenerator[str, None]:
    """Stream a chat response from Claude."""
    messages = []

    # Add context if provided
    if context:
        messages.append(
            {
                "role": "user",
                "content": f"Context about the current file:\n\n{context}",
            }
        )

    # Add conversation history
    for msg in history:
        messages.append(msg)

    # Add current message
    messages.append({"role": "user", "content": message})

    try:
        async with claude_client.messages.stream(
            model="claude-sonnet-4-20250514",
            max_tokens=2048,
            system=CHAT_SYSTEM_PROMPT,
            messages=messages,
        ) as stream:
            async for text in stream.text_stream:
                yield text
        yield "[DONE]"
    except Exception as e:
        yield f"[ERROR] {str(e)}"


async def get_file_analysis(
    source: str, filename: str, language: str
) -> Optional[dict]:
    """Get non-streaming file analysis as JSON."""
    prompt = FILE_SUMMARY_PROMPT.format(
        filename=filename, language=language, source=source[:4000]
    )

    try:
        response = await claude_client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=1024,
            system=EXPLAIN_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        )

        content = response.content[0].text
        # Parse JSON from response
        import json

        # Try to extract JSON from the response
        start = content.find("{")
        end = content.rfind("}") + 1
        if start >= 0 and end > start:
            json_str = content[start:end]
            return json.loads(json_str)
    except Exception:
        pass

    return None
