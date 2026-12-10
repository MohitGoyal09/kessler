"""Build the Relate store data/lessons.rl from the LLIS snapshot, the Gemini tags and the embeddings.

    python -m pipeline.build_graph --reset

Graph:
  (:Lesson)-[:FROM]->(:Center)          (:Lesson)-[:FOR]->(:Directorate)
  (:Lesson)-[:AFFECTS]->(:Subsystem)    (:Lesson)-[:FAILED_BY]->(:FailureMode)
  (:Lesson)-[:CAUSED_BY]->(:Cause)      (:Lesson)-[:DURING]->(:Phase)
  (:Lesson)-[:INVOLVES]->(:Component)   (:Lesson)-[:ABOUT]->(:Mission)
  (:Lesson)-[:REFERENCES]->(:Lesson)    (:Component)-[:PART_OF {lessons}]->(:Subsystem)
  (:Component)-[:KIND_OF]->(:Component)
"""
from __future__ import annotations

import argparse
import gzip
import json
import os
import re
from collections import Counter, defaultdict

import relate

from pipeline.extract import OUT as EXTRACTED, ROOT, clean, load_raw
from pipeline.normalise import component_name, kind_of, mission_name

EMB = ROOT / "data/embeddings.json.gz"
STORE = os.getenv("RELATE_STORE", str(ROOT / "data/lessons.rl"))
DUMP_VERSION = "1"
NO_CONTROL = {"", "none", "n/a", "na", "tbd", "tbd nasa response", "not applicable"}
REF_RE = re.compile(r"(?:Lesson|LLIS|Lessons Learned)\s*(?:No\.|Number|#|Entry|ID)?\s*#?\s*(\d{3,5})", re.I)


def _org(d: dict) -> tuple[str, str]:
    o = d.get("organization")
    if isinstance(o, dict) and o.get("abr"):
        return o["abr"].upper(), o.get("name", o["abr"])
    return "UNK", "Unknown centre"


def _names(field) -> list[str]:
    if not isinstance(field, dict):
        return []
    return [n.strip() for n in field.get("name") or [] if n and n.strip() and n.strip() != "None"]


def lesson_rows(raw: list[dict], tags: dict[str, dict], emb: dict[str, list[float]]) -> list[dict]:
    rows = []
    for d in raw:
        n = str(d["lesson_number"])
        t = tags.get(n, {})
        abr, _ = _org(d)
        evidence = clean(d.get("evidence"))
        date = str(d.get("lesson_date") or "")[:10]
        rows.append({
            "number": n, "title": clean(d.get("title")), "date": date, "year": int(date[:4]) if date[:4].isdigit() else 0,
            "center": abr, "url": f"https://llis.nasa.gov/lesson/{n}",
            "abstract": clean(d.get("lessonAbstract")), "driving_event": clean(d.get("drivingEvent")),
            "lesson": clean(d.get("lesson")), "recommendation": clean(d.get("recommendation")),
            "evidence": evidence, "recurrence_control": evidence.lower().strip(" .") not in NO_CONTROL,
            "event_type": t.get("event_type", ""), "consequence": t.get("consequence", ""),
            "risk": t.get("risk", ""), "check": t.get("check", ""),
            "repeat_of_earlier": bool(t.get("repeat_of_earlier")), "repeat_quote": t.get("repeat_quote", ""),
            "tagged": bool(t), "emb": emb.get(n),
        })
    return rows


def edges(raw: list[dict], tags: dict[str, dict]) -> dict[str, list[dict]]:
    numbers = {str(d["lesson_number"]) for d in raw}
    e: dict[str, list[dict]] = defaultdict(list)
    for d in raw:
        n = str(d["lesson_number"])
        t = tags.get(n, {})
        e["FROM"].append({"n": n, "v": _org(d)[0]})
        e["FOR"] += [{"n": n, "v": v} for v in dict.fromkeys(_names(d.get("missionDirectorate")))]
        e["AFFECTS"] += [{"n": n, "v": v} for v in dict.fromkeys(t.get("subsystems", []))]
        e["FAILED_BY"] += [{"n": n, "v": v} for v in dict.fromkeys(t.get("failure_modes", []))]
        e["CAUSED_BY"] += [{"n": n, "v": v} for v in dict.fromkeys(t.get("causes", []))]
        e["DURING"] += [{"n": n, "v": v} for v in dict.fromkeys(t.get("phases", []))]
        comps = {c for c in map(component_name, t.get("components", [])) if c}
        e["INVOLVES"] += [{"n": n, "v": c} for c in sorted(comps)]
        missions = {m for m in map(mission_name, t.get("missions", [])) if m}
        e["ABOUT"] += [{"n": n, "v": m} for m in sorted(missions)]
        text = " ".join(clean(d.get(k)) for k in ("drivingEvent", "lesson", "recommendation", "evidence", "lessonAbstract"))
        refs = {m for m in REF_RE.findall(text) if m in numbers and m != n}
        e["REFERENCES"] += [{"n": n, "v": m} for m in sorted(refs)]
    return e


TARGET = {"FROM": ("Center", "abr"), "FOR": ("Directorate", "name"), "AFFECTS": ("Subsystem", "name"),
          "FAILED_BY": ("FailureMode", "name"), "CAUSED_BY": ("Cause", "name"), "DURING": ("Phase", "name"),
          "INVOLVES": ("Component", "name"), "ABOUT": ("Mission", "name"), "REFERENCES": ("Lesson", "number")}


def write(conn, raw: list[dict], tags: dict[str, dict], emb: dict[str, list[float]]) -> None:
    q = conn.execute
    for label, key in {(lbl, k) for lbl, k in TARGET.values()}:
        q(f"CREATE INDEX {label.lower()}_{key} IF NOT EXISTS FOR (x:{label}) ON (x.{key})")
    rows = lesson_rows(raw, tags, emb)
    for i in range(0, len(rows), 200):
        q("UNWIND $rows AS r CREATE (l:Lesson) SET l = r", {"rows": rows[i:i + 200]})
    centers: dict[str, str] = {}
    for d in raw:  # one node per centre code; LLIS spells some centres several ways (NESC has six names)
        abr, name = _org(d)
        centers.setdefault(abr, name)
    q("UNWIND $rows AS r CREATE (:Center {abr: r[0], name: r[1]})", {"rows": [list(c) for c in centers.items()]})
    e = edges(raw, tags)
    for rel, pairs in e.items():
        label, key = TARGET[rel]
        if label not in ("Center", "Lesson"):
            q(f"UNWIND $vs AS v MERGE (:{label} {{{key}: v}})", {"vs": sorted({p['v'] for p in pairs})})
        for i in range(0, len(pairs), 500):
            q(f"UNWIND $rows AS r MATCH (l:Lesson {{number: r.n}}) MATCH (x:{label} {{{key}: r.v}}) "
              f"CREATE (l)-[:{rel}]->(x)", {"rows": pairs[i:i + 500]})
    # Component -> Subsystem: the subsystem a component is most often filed under (at least 2 lessons).
    co = Counter((c["v"], s["v"]) for n_c in _by_lesson(e["INVOLVES"]).items()
                 for c in n_c[1] for s in _by_lesson(e["AFFECTS"]).get(n_c[0], []))
    best: dict[str, tuple[str, int]] = {}
    for (comp, sub), k in co.items():
        if k >= 2 and k > best.get(comp, ("", 0))[1]:
            best[comp] = (sub, k)
    q("UNWIND $rows AS r MATCH (c:Component {name: r.c}) MATCH (s:Subsystem {name: r.s}) "
      "CREATE (c)-[:PART_OF {lessons: r.k}]->(s)",
      {"rows": [{"c": c, "s": s, "k": k} for c, (s, k) in best.items()]})
    # Component -> broader component ('check valve' KIND_OF 'valve').
    comps = {p["v"] for p in e["INVOLVES"]}
    q("UNWIND $rows AS r MATCH (a:Component {name: r.a}) MATCH (b:Component {name: r.b}) CREATE (a)-[:KIND_OF]->(b)",
      {"rows": [{"a": c, "b": kind_of(c, comps)} for c in sorted(comps) if kind_of(c, comps)]})
    # Counts used for ranking and the UI.
    q("MATCH (c:Component)<-[:INVOLVES]-(l:Lesson) WITH c, count(l) AS k SET c.lessons = k")
    q("MATCH (m:Mission)<-[:ABOUT]-(l:Lesson) WITH m, count(l) AS k SET m.lessons = k")
    q("MATCH (f:FailureMode)<-[:FAILED_BY]-(l:Lesson) WITH f, count(l) AS k SET f.lessons = k")
    q("CREATE FULLTEXT INDEX lesson_ft IF NOT EXISTS FOR (l:Lesson) ON EACH [l.title, l.abstract, l.lesson, l.recommendation, l.risk]")
    q("CREATE FULLTEXT INDEX component_ft IF NOT EXISTS FOR (c:Component) ON EACH [c.name]")
    q("CREATE FULLTEXT INDEX mission_ft IF NOT EXISTS FOR (m:Mission) ON EACH [m.name]")
    dim = len(next(iter(emb.values())))
    q("CREATE VECTOR INDEX lesson_vec IF NOT EXISTS FOR (l:Lesson) ON l.emb OPTIONS "
      f"{{indexConfig: {{`vector.dimensions`: {dim}, `vector.similarity_function`: 'cosine'}}}}")
    q("CREATE (:Meta {dump_version: $v, lessons: $n, tagged: $t})",
      {"v": DUMP_VERSION, "n": len(rows), "t": sum(r["tagged"] for r in rows)})


def _by_lesson(pairs: list[dict]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = defaultdict(list)
    for p in pairs:
        out[p["n"]].append(p)
    return out


def load_inputs() -> tuple[list[dict], dict[str, dict], dict[str, list[float]]]:
    raw = load_raw()
    tags = {}
    if EXTRACTED.exists():
        tags = {r["number"]: r for r in map(json.loads, EXTRACTED.open()) if "error" not in r}
    with gzip.open(EMB, "rt") as f:
        emb = json.load(f)
    return raw, tags, emb


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--store", default=STORE)
    ap.add_argument("--reset", action="store_true")
    a = ap.parse_args()
    if a.reset and os.path.exists(a.store):
        os.remove(a.store)
    conn = relate.connect(a.store)
    raw, tags, emb = load_inputs()
    write(conn, raw, tags, emb)
    for label in ("Lesson", "Center", "Subsystem", "FailureMode", "Component", "Mission"):
        print(label, conn.execute(f"MATCH (x:{label}) RETURN count(x) AS n").fetchone()["n"])
    print("edges", conn.execute("MATCH ()-[r]->() RETURN count(r) AS n").fetchone()["n"])
    conn.close()


if __name__ == "__main__":
    main()
