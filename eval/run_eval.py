"""Would Hindsight have warned them? A time-travel eval on real NASA mishaps.

For each test mishap (an 'Actual mishap or anomaly' lesson, 2003 or later):
  1. Gemini rewrites the lesson as the plan the team had BEFORE the event (project, hardware, activity, phase),
     with no mention of the problem. A second Gemini call rejects plans that hint at what went wrong.
  2. Each system sees only that plan, and only lessons dated before the mishap (as_of = the lesson's date):
       hindsight  - premortem(): graph match + vector match, rolled up into failure modes
       vector     - the same embedding, top lessons by cosine only, their failure modes by frequency
       llm        - Gemini alone picks the 5 likeliest failure modes from the same list
       base-rate  - the 5 most common failure modes among earlier mishaps (no plan at all)
  3. Metrics:
       mode@3 / mode@5 : one of the mishap's actual failure modes is in the system's top 3 / 5
       warned@5        : an LLM judge, shown the actual mishap and a retrieved earlier lesson, says reading that
                         lesson would have warned the team (hindsight and vector only: they retrieve lessons)

    python -m eval.run_eval --split dev     # 20 cases used while tuning the pre-mortem
    python -m eval.run_eval --split test    # 40 held-out cases, run once at the end; writes eval/RESULTS.md
"""
from __future__ import annotations

import argparse
import concurrent.futures as cf
import json
import random
import time
from collections import Counter
from pathlib import Path

from google.genai import types

from app import llm
from app.premortem import premortem
from app.relate_db import ro
from pipeline.extract import FAILURE_MODES

HERE = Path(__file__).resolve().parent
CASES, REPORT = HERE / "cases.jsonl", HERE / "RESULTS.md"
SEED = 7

PLAN_PROMPT = """Below is a NASA lessons-learned record about something that went wrong.
Write the short plan (4-6 sentences) the team might have written BEFORE it happened: the project or mission,
the hardware or software involved, the activity being planned and the project phase.
Do NOT mention or hint at the problem, its cause, its symptoms, any failure, risk, precaution or lesson.
Write it as a neutral plan, in the team's voice. Output only the plan.

RECORD
"""
LEAK_PROMPT = """A plan was written from the incident below, and must not reveal what went wrong.
Answer LEAK if the plan states or clearly hints at the specific problem, its cause or a precaution against it;
otherwise answer CLEAN. Answer with one word.

INCIDENT
{incident}

PLAN
{plan}"""
LLM_PROMPT = """You are a NASA safety engineer doing a pre-mortem. Read the plan and pick the 5 failure modes
most likely to cause a mishap, most likely first, from this list only:
{modes}

PLAN
{plan}"""
JUDGE_PROMPT = """An incident happened (INCIDENT). Before it, the team could have read an earlier NASA lesson (LESSON).
Would reading LESSON have warned this team about what actually went wrong in INCIDENT, specifically enough to act on?
Answer YES or NO, then one short reason.

INCIDENT
{incident}

LESSON
{lesson}"""


def gen(prompt: str, schema: dict | None = None, retries: int = 4) -> str:
    cfg = types.GenerateContentConfig(temperature=0, max_output_tokens=2048,
                                      thinking_config=types.ThinkingConfig(thinking_level="low"),
                                      **({"response_mime_type": "application/json", "response_json_schema": schema}
                                         if schema else {}))
    for attempt in range(retries):
        try:
            return llm.client().models.generate_content(model=llm.MODEL, contents=prompt, config=cfg).text or ""
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(3 * 2 ** attempt)


def incident_text(n: str) -> dict:
    r = ro("""MATCH (l:Lesson {number: $n}) OPTIONAL MATCH (l)-[:FAILED_BY]->(f:FailureMode)
              RETURN l.number AS number, l.title AS title, l.date AS date, l.center AS center,
                     l.abstract AS abstract, l.driving_event AS driving_event, l.lesson AS lesson,
                     collect(f.name) AS modes""", {"n": n})[0]
    r["text"] = f"{r['title']}\n{r['abstract']}\n{r['driving_event']}\n{r['lesson']}"[:6000]
    return r


def pick_cases(n: int) -> list[str]:
    rows = ro("""MATCH (l:Lesson) WHERE l.event_type = 'Actual mishap or anomaly' AND l.year >= 2003
                   AND size(l.driving_event) > 300
                 MATCH (e:Lesson) WHERE e.date < l.date AND e.event_type <> ''
                 WITH l, count(e) AS earlier WHERE earlier >= 200
                 RETURN l.number AS n ORDER BY n""")
    pool = [r["n"] for r in rows]
    random.Random(SEED).shuffle(pool)
    return pool[:n]


def make_case(n: str) -> dict | None:
    inc = incident_text(n)
    plan = gen(PLAN_PROMPT + inc["text"]).strip()
    verdict = gen(LEAK_PROMPT.format(incident=inc["text"], plan=plan)).strip().upper()
    return {"number": n, "date": inc["date"], "center": inc["center"], "title": inc["title"], "plan": plan,
            "gold_modes": inc["modes"], "leak": not verdict.startswith("CLEAN")}


def run_hindsight(case: dict) -> dict:
    r = premortem(case["plan"], as_of=case["date"], top_risks=10)
    return {"modes": [x["failure_mode"] for x in r.get("risks", [])],
            "lessons": [x["number"] for x in r.get("lessons", [])][:5]}


def run_vector(case: dict) -> dict:
    vec = llm.embed_query(case["plan"])
    rows = ro("""MATCH (l:Lesson) SEARCH l IN (VECTOR INDEX lesson_vec FOR $v LIMIT 300) SCORE AS s
                 WHERE l.date < $asof AND l.event_type <> ''
                 OPTIONAL MATCH (l)-[:FAILED_BY]->(f:FailureMode)
                 RETURN l.number AS n, s, collect(f.name) AS modes ORDER BY s DESC LIMIT 15""",
              {"v": list(vec), "asof": case["date"]})
    score = Counter()
    for r in rows:
        for m in r["modes"]:
            score[m] += r["s"]
    return {"modes": [m for m, _ in score.most_common(10)], "lessons": [r["n"] for r in rows[:5]]}


def run_llm(case: dict) -> dict:
    schema = {"type": "object", "properties": {"modes": {"type": "array", "items": {"type": "string", "enum": FAILURE_MODES},
                                                         "minItems": 5, "maxItems": 5}}, "required": ["modes"]}
    out = json.loads(gen(LLM_PROMPT.format(modes="\n".join(f"- {m}" for m in FAILURE_MODES), plan=case["plan"]), schema))
    return {"modes": list(dict.fromkeys(out["modes"]))}


def run_base(case: dict) -> dict:
    rows = ro("""MATCH (l:Lesson)-[:FAILED_BY]->(f:FailureMode)
                 WHERE l.date < $asof AND l.event_type = 'Actual mishap or anomaly'
                 RETURN f.name AS m, count(l) AS k ORDER BY k DESC LIMIT 5""", {"asof": case["date"]})
    return {"modes": [r["m"] for r in rows]}


def judge(case: dict, lesson_number: str) -> bool:
    inc = incident_text(case["number"])["text"]
    les = ro("MATCH (l:Lesson {number: $n}) RETURN l.title AS t, l.abstract AS a, l.lesson AS b, l.recommendation AS c",
             {"n": lesson_number})[0]
    out = gen(JUDGE_PROMPT.format(incident=inc, lesson=f"{les['t']}\n{les['a']}\n{les['b']}\n{les['c']}"[:4000]))
    return out.strip().upper().startswith("YES")


SYSTEMS = {"hindsight": run_hindsight, "vector": run_vector, "llm": run_llm, "base-rate": run_base}


def evaluate(case: dict) -> dict:
    out = {"number": case["number"], "gold": case["gold_modes"]}
    for name, fn in SYSTEMS.items():
        try:
            r = fn(case)
        except Exception as e:
            out[name] = {"error": str(e)[:200]}
            continue
        gold = set(case["gold_modes"])
        r["mode@3"] = bool(gold & set(r["modes"][:3]))
        r["mode@5"] = bool(gold & set(r["modes"][:5]))
        if r.get("lessons"):
            r["judged"] = {n: judge(case, n) for n in r["lessons"]}
            r["warned@5"] = any(r["judged"].values())
        out[name] = r
    return out


def summarise(results: list[dict], n_cases: int, n_leaky: int) -> str:
    lines = ["# Eval: would Hindsight have warned them?", "",
             f"{len(results)} held-out real NASA mishaps (2003 or later; 20 other cases were used for tuning). Each system sees only a pre-event plan (written by "
             f"Gemini from the lesson, {n_leaky} of {n_cases} drafts dropped by the leak check) and only lessons "
             "dated before the mishap.", "",
             "| System | Right failure mode in top 3 | in top 5 | An earlier lesson would have warned (top 5) |",
             "|---|---|---|---|"]
    for name in SYSTEMS:
        ok = [r[name] for r in results if "error" not in r.get(name, {"error": 1})]
        pct = lambda k: f"{100 * sum(x.get(k, False) for x in ok) / len(ok):.0f}%" if ok else "-"
        warned = pct("warned@5") if name in ("hindsight", "vector") else "n/a"
        lines.append(f"| {name} | {pct('mode@3')} | {pct('mode@5')} | {warned} |")
    errors = sum("error" in r.get(s, {}) for r in results for s in SYSTEMS)
    lines += ["", f"Errors: {errors}.", "", "## Limits",
              "- The plans are rewritten by Gemini from each lesson. The leak check removes plans that reveal the problem, "
              "but some signal about the hardware and activity remains by design: that is what a real plan contains.",
              "- Gold failure modes are the Gemini tags of the mishap lesson itself (the same tagger that built the graph). "
              "The systems never see the mishap lesson: it is dated on or after as_of.",
              "- warned@5 uses an LLM judge (Gemini). Every judgment is in `eval/results_test.jsonl` for inspection.",
              "- One run at temperature 0, no confidence intervals."]
    return "\n".join(lines) + "\n"


N_DEV, N_TEST, N_DRAFT = 20, 40, 90


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--split", choices=["dev", "test"], default="dev")
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args()
    if CASES.exists():
        cases = [json.loads(l) for l in CASES.open()]
    else:
        with cf.ThreadPoolExecutor(a.workers) as pool:
            cases = list(pool.map(make_case, pick_cases(N_DRAFT)))
        CASES.write_text("".join(json.dumps(c) + "\n" for c in cases))
    clean = [c for c in cases if not c["leak"]]
    split = clean[:N_DEV] if a.split == "dev" else clean[N_DEV:N_DEV + N_TEST]
    print(f"{len(cases)} drafted, {len(clean)} clean; running {len(split)} {a.split} cases", flush=True)
    with cf.ThreadPoolExecutor(a.workers) as pool:
        results = list(pool.map(evaluate, split))
    out = HERE / f"results_{a.split}.jsonl"
    out.write_text("".join(json.dumps(r) + "\n" for r in results))
    report = summarise(results, len(cases), sum(c["leak"] for c in cases))
    if a.split == "test":
        REPORT.write_text(report)
    print(report)


if __name__ == "__main__":
    main()
