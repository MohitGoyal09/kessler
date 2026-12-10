"""Gemini access shared by the agent, the pre-mortem and search. Everything degrades gracefully without a key."""
from __future__ import annotations

import os
from functools import lru_cache

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
EMBED_MODEL = "gemini-embedding-001"
EMBED_DIM = 768


def has_key() -> bool:
    return bool(os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY"))


@lru_cache(maxsize=1)
def client():
    from google import genai
    return genai.Client()


@lru_cache(maxsize=256)
def embed_query(text: str) -> tuple[float, ...] | None:
    """Unit-length query embedding, or None when no key is set or the call fails."""
    if not has_key() or not text.strip():
        return None
    from google.genai import types
    try:
        r = client().models.embed_content(model=EMBED_MODEL, contents=[text[:7000]],
                                          config=types.EmbedContentConfig(task_type="RETRIEVAL_QUERY",
                                                                          output_dimensionality=EMBED_DIM))
    except Exception:
        return None
    v = r.embeddings[0].values
    n = sum(x * x for x in v) ** 0.5 or 1.0
    return tuple(x / n for x in v)
