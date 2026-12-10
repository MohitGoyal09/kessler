"""Read each NASA lesson with Gemini and tag it with a fixed vocabulary.

Fixed lists (not free text) are what make the graph work: two lessons written at
different centres, years apart, only meet in the graph if they point at the same
Subsystem / FailureMode node. Free-text components are normalised later.

    python -m pipeline.extract            # resumes; writes data/extracted.jsonl
"""
from __future__ import annotations

import concurrent.futures as cf
import gzip
import html
import json
import os
import re
import sys
import time
from pathlib import Path

from google import genai
from google.genai import types

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data/raw/llis_lessons.json.gz"
OUT = ROOT / "data/extracted.jsonl"
MODEL = os.getenv("EXTRACT_MODEL", "gemini-3.8-flash")
WORKERS = int(os.getenv("EXTRACT_WORKERS", "12"))

SUBSYSTEMS = [
    "Propulsion", "Electrical Power", "Avionics and Electronics", "Flight Software",
    "Ground Software and Data Systems", "Guidance, Navigation and Control", "Communications",
    "Thermal Control", "Structures and Materials", "Mechanisms and Deployables",
    "Pyrotechnics and Energetics", "Cryogenics and Fluid Systems", "Life Support and Crew Systems",
    "EVA and Spacesuits", "Science Instruments and Payloads", "Launch Vehicle and Integration",
    "Entry, Descent and Landing", "Robotics", "Aircraft and Flight Research",
    "Ground Support Equipment and Facilities", "Test Facilities and Equipment",
    "Program Management and Process",
]
FAILURE_MODES = [
    "Contamination or foreign object debris", "Wiring, connector or harness fault",
    "Electrostatic discharge or electromagnetic interference", "Software logic or coding error",
    "Interface or units mismatch", "Requirements gap or error", "Configuration or version control error",
    "Inadequate testing (not test-as-you-fly)", "Procedure inadequate or not followed",
    "Human error in handling or operations", "Insufficient design margin", "Fatigue, cracking or fracture",
    "Corrosion or material degradation", "Leak or seal failure", "Over- or under-temperature",
    "Vibration, shock or acoustic damage", "Radiation effects", "Parts quality or supplier defect",
    "Workmanship or manufacturing defect", "Communication or coordination breakdown",
    "Schedule or budget pressure", "Inadequate review or independent oversight",
    "Hazardous energy or materials exposure", "Commanding, telemetry or data loss",
    "Single point failure or no redundancy", "Lost knowledge or poor documentation",
]
CAUSES = ["Design", "Manufacturing and workmanship", "Test and verification", "Operations and human factors",
          "Management and organisation", "Supplier and parts", "Natural environment"]
PHASES = ["Concept and design", "Fabrication and assembly", "Integration and test", "Launch processing",
          "Flight operations", "Recovery and post-flight", "Ground operations and maintenance", "Programme-wide"]
CONSEQUENCES = ["Injury or fatality", "Loss of mission or vehicle", "Mission or test degraded",
                "Hardware damage, cost or schedule impact", "Close call, no damage", "No event (guidance only)"]
EVENT_TYPES = ["Actual mishap or anomaly", "Close call", "Best practice or guideline"]


def _enum_list(values: list[str], lo: int, hi: int) -> dict:
    return {"type": "array", "items": {"type": "string", "enum": values}, "minItems": lo, "maxItems": hi}


SCHEMA = {
    "type": "object",
    "properties": {
        "event_type": {"type": "string", "enum": EVENT_TYPES},
        "subsystems": _enum_list(SUBSYSTEMS, 1, 3),
        "failure_modes": _enum_list(FAILURE_MODES, 1, 3),
        "causes": _enum_list(CAUSES, 1, 2),
        "phases": _enum_list(PHASES, 1, 2),
        "consequence": {"type": "string", "enum": CONSEQUENCES},
        "components": {"type": "array", "items": {"type": "string"}, "maxItems": 4,
                       "description": "Generic hardware or software items involved, lower case, singular, 1-3 words, "
                                      "no part numbers or project names. E.g. 'connector', 'o-ring', 'battery', "
                                      "'reaction wheel', 'flight software parameter'."},
        "missions": {"type": "array", "items": {"type": "string"}, "maxItems": 4,
                     "description": "Named NASA programmes, missions, vehicles or facilities the lesson is about, "
                                    "official short name, e.g. 'Space Shuttle', 'Mars Climate Orbiter', "
                                    "'International Space Station', 'Hubble Space Telescope'. Empty if none named."},
        "repeat_of_earlier": {"type": "boolean",
                              "description": "True only if the text says this problem had happened before "
                                             "(a recurrence, a repeat, 'again', 'similar previous incident')."},
        "repeat_quote": {"type": "string", "description": "Short exact quote showing the recurrence, or ''."},
        "risk": {"type": "string", "description": "One plain sentence: what can go wrong, stated generally "
                                                  "so it applies to other projects."},
        "check": {"type": "string", "description": "One imperative sentence: what a team should do to avoid it."},
    },
    "required": ["event_type", "subsystems", "failure_modes", "causes", "phases", "consequence", "components",
                 "missions", "repeat_of_earlier", "repeat_quote", "risk", "check"],
}

PROMPT = """You tag NASA lessons-learned records for a knowledge graph. Read the record and fill the schema.
Pick enum values that describe the actual problem, not every word mentioned. Prefer the most specific value.
Use "Program Management and Process" only when no hardware or software subsystem is involved.

RECORD
"""

TAG_RE = re.compile(r"<[^>]+>")
WS_RE = re.compile(r"\s+")
QUOT_RE = re.compile(r"quot([A-Za-z][^\s]*?)quot")


def clean(s) -> str:
    if not s or str(s).strip() in ("None", "N/A"):
        return ""
    text = html.unescape(TAG_RE.sub(" ", str(s))).replace("\u00bf", "'")  # LLIS stores curly quotes as '¿'
    text = QUOT_RE.sub(r'"\1"', text)  # some records lost the '&' of '&quot;': 'quotPoppingquot'
    return WS_RE.sub(" ", text).strip()


def load_raw() -> list[dict]:
    with gzip.open(RAW, "rt") as f:
        return [d for d in json.load(f) if d.get("title") and d.get("lesson_number")]


def record_text(d: dict) -> str:
    org = (d.get("organization") or {}).get("name", "") if isinstance(d.get("organization"), dict) else ""
    parts = [f"Title: {clean(d.get('title'))}", f"Centre: {org}", f"Date: {d.get('lesson_date', '')}",
             f"Abstract: {clean(d.get('lessonAbstract'))}", f"Driving event: {clean(d.get('drivingEvent'))}",
             f"Lesson: {clean(d.get('lesson'))}", f"Recommendation: {clean(d.get('recommendation'))}"]
    return "\n".join(parts)[:14000]


def tag(client: genai.Client, d: dict) -> dict:
    cfg = types.GenerateContentConfig(response_mime_type="application/json", response_json_schema=SCHEMA,
                                      temperature=0, max_output_tokens=4096,
                                      thinking_config=types.ThinkingConfig(thinking_level="low"))
    for attempt in range(4):
        try:
            r = client.models.generate_content(model=MODEL, contents=PROMPT + record_text(d), config=cfg)
            out = json.loads(r.text)
            return {"number": str(d["lesson_number"]), "model": MODEL, **out}
        except Exception as e:  # rate limits and transient 5xx: back off, then give up on this record
            if attempt == 3:
                return {"number": str(d["lesson_number"]), "error": str(e)[:300]}
            time.sleep(2 ** attempt * 3)


def main() -> None:
    done = set()
    if OUT.exists():
        done = {r["number"] for r in map(json.loads, OUT.open()) if "error" not in r}
    todo = [d for d in load_raw() if str(d["lesson_number"]) not in done]
    print(f"{len(done)} done, {len(todo)} to tag with {MODEL}", flush=True)
    client = genai.Client()
    with OUT.open("a") as out, cf.ThreadPoolExecutor(WORKERS) as pool:
        for i, rec in enumerate(pool.map(lambda d: tag(client, d), todo), 1):
            out.write(json.dumps(rec) + "\n")
            out.flush()
            if i % 50 == 0 or "error" in rec:
                print(i, rec.get("error", "ok")[:120], flush=True)
    errors = sum(1 for r in map(json.loads, OUT.open()) if "error" in r)
    print("finished; error rows:", errors, file=sys.stderr)


if __name__ == "__main__":
    main()
