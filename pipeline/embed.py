"""Embed every lesson once with Gemini, for the vector half of hybrid retrieval.

    python -m pipeline.embed     # writes data/embeddings.json.gz  {number: [768 floats]}
"""
from __future__ import annotations

import gzip
import json
import time

from google import genai
from google.genai import types

from pipeline.extract import ROOT, clean, load_raw

OUT = ROOT / "data/embeddings.json.gz"
MODEL = "gemini-embedding-001"
DIM = 768
BATCH = 50


def lesson_doc(d: dict) -> str:
    return " ".join([clean(d.get("title")), clean(d.get("lessonAbstract")), clean(d.get("drivingEvent")),
                     clean(d.get("lesson")), clean(d.get("recommendation"))])[:7000]


def embed(client: genai.Client, texts: list[str], task: str) -> list[list[float]]:
    cfg = types.EmbedContentConfig(task_type=task, output_dimensionality=DIM)
    for attempt in range(5):
        try:
            r = client.models.embed_content(model=MODEL, contents=texts, config=cfg)
            return [_unit(e.values) for e in r.embeddings]
        except Exception:
            if attempt == 4:
                raise
            time.sleep(2 ** attempt * 3)


def _unit(v: list[float]) -> list[float]:
    """Truncated (768-d) Gemini embeddings are not normalised; normalise so cosine == dot."""
    n = sum(x * x for x in v) ** 0.5 or 1.0
    return [round(x / n, 6) for x in v]


def main() -> None:
    raw = load_raw()
    client = genai.Client()
    out: dict[str, list[float]] = {}
    for i in range(0, len(raw), BATCH):
        chunk = raw[i:i + BATCH]
        vecs = embed(client, [lesson_doc(d) for d in chunk], "RETRIEVAL_DOCUMENT")
        out.update({str(d["lesson_number"]): v for d, v in zip(chunk, vecs)})
        print(len(out), flush=True)
    with gzip.open(OUT, "wt") as f:
        json.dump(out, f)


if __name__ == "__main__":
    main()
