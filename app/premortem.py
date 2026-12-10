"""Pre-mortem: which past NASA lessons apply to this plan, and what is most likely to go wrong?

1. Profile the plan with the same fixed vocabulary the lessons were tagged with (Gemini; without a key,
   known component names are matched in the text).
2. Graph match: lessons that share a component (directly, or a narrower/broader kind), a subsystem, a phase
   or a mission. Vector match: lessons whose text is close to the plan. Both are Relate queries.
3. Roll the matched lessons up into risks (failure modes), each backed by lessons from named centres, with
   the path that links it to the plan, and flags for silos and unverified fixes.
"""
from __future__ import annotations

import json
import re
from collections import Counter, defaultdict

from app import llm
from app.graph_tools import LESSON, SEVERE, Evidence, _asof, _close, _ft
from app.relate_db import ro
from pipeline.extract import PHASES, SUBSYSTEMS
from pipeline.normalise import component_name, kind_of, mission_name

MAX_PLAN_CHARS = 30_000
PROFILE_SCHEMA = {
    "type": "object",
    "properties": {
        "summary": {"type": "string", "description": "One sentence: what the plan is."},
        "subsystems": {"type": "array", "items": {"type": "string", "enum": SUBSYSTEMS}, "maxItems": 5},
        "phases": {"type": "array", "items": {"type": "string", "enum": PHASES}, "maxItems": 3},
        "components": {"type": "array", "items": {"type": "string"}, "maxItems": 12,
                       "description": "Generic hardware/software items the plan involves, lower case, singular, "
                                      "1-3 words, e.g. 'battery', 'connector', 'reaction wheel', 'flight software'."},
        "missions": {"type": "array", "items": {"type": "string"}, "maxItems": 4,
                     "description": "Named NASA programmes, vehicles or facilities the plan uses or resembles."},
    },
    "required": ["summary", "subsystems", "phases", "components", "missions"],
}
PROFILE_PROMPT = ("You read a mission plan, design review or test procedure and list what it involves, using the "
                  "schema. Only list things the text actually involves.\n\nPLAN\n")
# Score weights. Vector similarity says "reads alike"; graph matches say "same hardware, same subsystem, same phase".
W_VEC, W_COMP, W_SUB, W_PHASE, W_MISSION, W_SEVERE = 0.40, 0.30, 0.12, 0.08, 0.05, 0.05


def profile_plan(plan: str) -> dict:
    """What the plan involves, in the graph's vocabulary."""
    if llm.has_key():
        from google.genai import types
        try:
            r = llm.client().models.generate_content(
                model=llm.MODEL, contents=PROFILE_PROMPT + plan[:MAX_PLAN_CHARS],
                config=types.GenerateContentConfig(response_mime_type="application/json",
                                                   response_json_schema=PROFILE_SCHEMA, temperature=0,
                                                   max_output_tokens=4096,
                                                   thinking_config=types.ThinkingConfig(thinking_level="low")))
            return {**json.loads(r.text), "profiled_by": llm.MODEL}
        except Exception as e:
            fallback = _keyword_profile(plan)
            return {**fallback, "profiled_by": f"keywords (Gemini failed: {str(e)[:120]})"}
    return {**_keyword_profile(plan), "profiled_by": "keywords (no GEMINI_API_KEY)"}


def _keyword_profile(plan: str) -> dict:
    text = " " + re.sub(r"[^a-z0-9-]+", " ", plan.lower()) + " "
    singular = " " + " ".join(component_name(w) or w for w in text.split()) + " "
    names = [r["n"] for r in ro("MATCH (c:Component) WHERE c.lessons >= 2 RETURN c.name AS n")]
    comps = [n for n in names if len(n) > 3 and (f" {n} " in text or f" {n} " in singular)]
    missions = [r["n"] for r in ro("MATCH (m:Mission) WHERE m.lessons >= 2 RETURN m.name AS n")
                if re.search(rf"\b{re.escape(r['n'].lower())}\b", plan.lower())]
    return {"summary": "", "subsystems": [], "phases": [], "components": comps[:12], "missions": missions[:4]}


def _snap_components(raw: list[str]) -> dict[str, str]:
    """Plan component -> graph Component name (exact, broader kind, or a close full-text hit)."""
    known = {r["n"] for r in ro("MATCH (c:Component) RETURN c.name AS n")}
    out = {}
    for c in raw:
        n = component_name(c) or c.lower().strip()
        if n in known:
            out[c] = n
        elif kind_of(n, known):
            out[c] = kind_of(n, known)
        else:
            hits = ro("MATCH (c:Component) SEARCH c IN (FULLTEXT INDEX component_ft FOR $q LIMIT 5) SCORE AS s "
                      "RETURN c.name AS n ORDER BY s DESC, c.lessons DESC", {"q": _ft(n)}) if _ft(n) else []
            hit = next((h["n"] for h in hits if _close(n, h["n"])), None)
            if hit:
                out[c] = hit
    return out


def premortem(plan: str, as_of: str | None = None, top_risks: int = 6, progress=None) -> dict:
    """Pre-mortem for a mission plan, design review or test procedure: the past NASA lessons that apply,
    rolled up into the most likely failure modes, each with the graph path from the plan to the lesson.
    as_of (YYYY-MM-DD) only uses lessons written before that date."""
    plan = (plan or "").strip()[:MAX_PLAN_CHARS]
    if len(plan) < 40:
        return {"error": "Paste at least a few sentences of the plan."}
    as_of, top_risks = _asof(as_of), max(1, min(int(top_risks), 10))
    say = progress or (lambda stage, data: None)  # live stage events for the streaming endpoint
    prof = profile_plan(plan)
    say("profile", {"components": prof.get("components", [])[:16], "subsystems": prof.get("subsystems", []),
                    "missions": prof.get("missions", []), "summary": prof.get("summary", ""), "by": prof.get("profiled_by", "")})
    comps = _snap_components(prof.get("components", []))
    plan_comps = sorted(set(comps.values()))
    broader = {r["a"]: r["b"] for r in ro("MATCH (a:Component)-[:KIND_OF]->(b:Component) WHERE a.name IN $cs "
                                         "RETURN a.name AS a, b.name AS b", {"cs": plan_comps})}
    subs = [s for s in prof.get("subsystems", []) if s in SUBSYSTEMS and s != "Program Management and Process"]
    phases = [p for p in prof.get("phases", []) if p in PHASES]
    missions = sorted({mission_name(m) for m in prof.get("missions", []) if mission_name(m)})
    say("matched", {"components": plan_comps, "map": comps, "subsystems": subs, "missions": missions})

    cand: dict[str, dict] = defaultdict(lambda: {"comp": [], "subs": [], "phases": [], "missions": [], "vec": 0.0})
    # Graph match: same component, or one KIND_OF hop either way ('check valve' in a lesson matches 'valve').
    for r in ro("""MATCH (l:Lesson)-[:INVOLVES]->(lc:Component)
                   WHERE ($asof IS NULL OR l.date < $asof) AND l.event_type <> ''
                   OPTIONAL MATCH (lc)-[:KIND_OF]->(up:Component)
                   WITH l, lc, up WHERE lc.name IN $all OR up.name IN $comps
                   RETURN l.number AS n, lc.name AS lesson_comp, up.name AS via""",
                {"asof": as_of, "comps": plan_comps, "all": plan_comps + list(broader.values())}):
        how = ("same" if r["lesson_comp"] in plan_comps else
               "narrower" if r["via"] in plan_comps else "broader")
        plan_side = (r["lesson_comp"] if how == "same" else r["via"] if how == "narrower"
                     else next(a for a, b in broader.items() if b == r["lesson_comp"]))
        cand[r["n"]]["comp"].append({"plan": plan_side, "lesson": r["lesson_comp"], "how": how})
    if subs or phases or missions:
        for r in ro("""MATCH (l:Lesson) WHERE ($asof IS NULL OR l.date < $asof) AND l.event_type <> ''
                       OPTIONAL MATCH (l)-[:AFFECTS]->(s:Subsystem) WHERE s.name IN $subs
                       OPTIONAL MATCH (l)-[:DURING]->(p:Phase) WHERE p.name IN $phases
                       OPTIONAL MATCH (l)-[:ABOUT]->(m:Mission) WHERE m.name IN $missions
                       WITH l, collect(DISTINCT s.name) AS s, collect(DISTINCT p.name) AS p, collect(DISTINCT m.name) AS m
                       WHERE size(s) > 0 OR size(m) > 0
                       RETURN l.number AS n, s, p, m""",
                    {"asof": as_of, "subs": subs, "phases": phases, "missions": missions}):
            c = cand[r["n"]]
            c["subs"], c["phases"], c["missions"] = r["s"], r["p"], r["m"]
    say("graph", {"lessons": len(cand), "by_component": sum(1 for c in cand.values() if c["comp"])})
    vec = llm.embed_query(prof.get("summary", "") + "\n" + plan[:6000])
    if vec:
        for r in ro("""MATCH (l:Lesson) SEARCH l IN (VECTOR INDEX lesson_vec FOR $v LIMIT 300) SCORE AS s
                       WHERE ($asof IS NULL OR l.date < $asof) AND l.event_type <> ''
                       RETURN l.number AS n, s""", {"v": list(vec), "asof": as_of}):
            cand[r["n"]]["vec"] = r["s"]

    scored = {n: _score(c) for n, c in cand.items() if c["comp"] or c["vec"] >= 0.72 or len(c["subs"]) >= 1 and c["vec"]}
    best = sorted(scored, key=scored.get, reverse=True)[:60]
    if not best:
        return {"profile": {**prof, "components_in_graph": comps}, "risks": [], "lessons": [],
                "note": "No past lesson matched this plan's components, subsystems or text."}
    info = {r["number"]: r for r in ro(f"""MATCH (l:Lesson) WHERE l.number IN $ns
                                            OPTIONAL MATCH (l)-[:FAILED_BY]->(f:FailureMode)
                                            RETURN {LESSON}, collect(f.name) AS failures""", {"ns": best})}
    say("lessons", {"matched": len(scored), "similar_text": sum(1 for c in cand.values() if c["vec"] >= 0.72),
                    "centres": dict(Counter(info[n]["center"] for n in best if n in info).most_common())})
    risks = _roll_up(best, scored, info, cand)[:top_risks]
    _flag_silos_and_recurrences(risks, plan_comps, as_of, {n: c["comp"] for n, c in cand.items()})
    say("risks", {"risks": [{"failure_mode": k["failure_mode"], "n_lessons": k["n_lessons"], "centres": len(k["centers"]),
                             "severe": k["severe"], "silo": bool(k["silo"]), "recurrence": bool(k["recurrence"])} for k in risks]})
    return {"profile": {**prof, "components_in_graph": comps, "subsystems": subs, "phases": phases,
                        "missions": missions},
            "as_of": as_of, "retrieval": "graph + vector" if vec else "graph only (no embedding)",
            "n_matched": len(scored),
            "n_centers": len({info[n]["center"] for n in best if n in info}),
            "risks": risks,
            "lessons": [{**info[n], "score": round(scored[n], 3), "why": _why(cand[n])} for n in best[:15] if n in info],
            "graph": _graph(plan_comps, risks, info, cand)}


def _score(c: dict) -> float:
    comp = max([1.0 if m["how"] == "same" else 0.7 for m in c["comp"]], default=0.0)
    vec = min(max((c["vec"] - 0.70) / 0.18, 0.0), 1.0)
    return (W_VEC * vec + W_COMP * comp + W_SUB * min(len(c["subs"]), 2) / 2 + W_PHASE * bool(c["phases"])
            + W_MISSION * bool(c["missions"]))


def _roll_up(best: list[str], scored: dict, info: dict, cand: dict) -> list[dict]:
    by_mode: dict[str, list[str]] = defaultdict(list)
    for n in best:
        for f in info.get(n, {}).get("failures", []):
            by_mode[f].append(n)
    risks = []
    for mode, ns in by_mode.items():
        ns = sorted(ns, key=lambda n: scored[n] + W_SEVERE * (info[n]["consequence"] in SEVERE), reverse=True)
        risks.append({
            "failure_mode": mode, "score": round(sum(scored[n] for n in ns[:5]), 3), "n_lessons": len(ns),
            "centers": sorted({info[n]["center"] for n in ns}),
            "years": [min(info[n]["year"] for n in ns), max(info[n]["year"] for n in ns)],
            "severe": sum(info[n]["consequence"] in SEVERE for n in ns),
            "_all": ns,
        })
    risks.sort(key=lambda r: r["score"], reverse=True)
    shown: set[str] = set()
    for r in risks:  # strongest risk first; a lesson is shown under one risk only, so the list never repeats itself
        picked = [n for n in r["_all"] if n not in shown][:4] or r["_all"][:1]
        shown.update(picked)
        r["lessons"] = [{**{k: info[n][k] for k in ("number", "title", "center", "year", "consequence", "risk",
                                                      "check", "url", "recurrence_control")},
                         "score": round(scored[n], 3), "why": _why(cand[n])} for n in picked]
    return risks


def _why(c: dict) -> list[str]:
    out = []
    for m in c["comp"][:2]:
        out.append(f"plan involves '{m['plan']}'" + ("" if m["how"] == "same" else
                   f"; lesson is about '{m['lesson']}', a {'narrower' if m['how'] == 'narrower' else 'broader'} kind"))
    if c["subs"]:
        out.append("same subsystem: " + ", ".join(c["subs"]))
    if c["phases"]:
        out.append("same phase: " + ", ".join(c["phases"]))
    if c["missions"]:
        out.append("same programme: " + ", ".join(c["missions"]))
    if c["vec"] >= 0.72:
        out.append(f"text similarity {c['vec']:.2f}")
    return out


def _flag_silos_and_recurrences(risks: list[dict], plan_comps: list[str], as_of: str | None, cand_comps: dict) -> None:
    """Per risk, the graph-only warnings, tied to a component in the plan:
    silo: lessons on (that component, this failure mode) come from 3+ centres and none references another;
    unverified: an earlier lesson with no documented recurrence control, then a later mishap, same pair."""
    modes = [r["failure_mode"] for r in risks]
    silos = ro("""MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)
                  WHERE c.name IN $comps AND ($asof IS NULL OR l.date < $asof)
                  MATCH (l)-[:FAILED_BY]->(f:FailureMode) WHERE f.name IN $modes
                  WITH c, f, collect(DISTINCT l.center) AS centers, collect(DISTINCT l.number) AS ns,
                       min(l.year) AS first, max(l.year) AS last
                  WHERE size(centers) >= 3
                  OPTIONAL MATCH (a:Lesson)-[x:REFERENCES]->(b:Lesson) WHERE a.number IN ns AND b.number IN ns
                  WITH c, f, centers, ns, first, last, count(x) AS links WHERE links = 0
                  RETURN f.name AS mode, c.name AS component, centers, size(ns) AS lessons, first, last, ns
                  ORDER BY size(centers) DESC""", {"comps": plan_comps, "modes": modes, "asof": as_of})
    recur = ro("""MATCH (a:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)<-[:KIND_OF*0..1]-(:Component)<-[:INVOLVES]-(b:Lesson)
                  WHERE c.name IN $comps AND a.year < b.year AND NOT a.recurrence_control
                    AND b.event_type = 'Actual mishap or anomaly' AND ($asof IS NULL OR b.date < $asof)
                  MATCH (a)-[:FAILED_BY]->(f:FailureMode)<-[:FAILED_BY]-(b) WHERE f.name IN $modes
                  RETURN f.name AS mode, c.name AS component, a.number AS earlier, a.center AS earlier_center,
                         a.year AS earlier_year, b.number AS later, b.center AS later_center, b.year AS later_year,
                         b.title AS later_title
                  ORDER BY b.year - a.year DESC""", {"comps": plan_comps, "modes": modes, "asof": as_of})
    used_checks: set[str] = set()
    for r in risks:
        r.pop("_all")
        top = {l["number"]: l["center"] for l in r["lessons"]}
        # Flags must be earned by the lessons this risk actually shows, or every risk gets them and they mean nothing.
        r["silo"] = next(({k: v for k, v in x.items() if k not in ("mode", "ns")} for x in silos
                          if x["mode"] == r["failure_mode"] and len(x["centers"]) >= 4
                          and len({top[n] for n in top if n in set(x["ns"])}) >= 2), None)
        r["recurrence"] = next(({k: v for k, v in x.items() if k != "mode"} for x in recur
                                if x["mode"] == r["failure_mode"] and (x["earlier"] in top or x["later"] in top)), None)
        checks = [l["check"] for l in r["lessons"] if l.get("check") and l["check"] not in used_checks]
        r["checklist"] = list(dict.fromkeys(checks))[:3]
        used_checks.update(r["checklist"])


def _graph(plan_comps: list[str], risks: list[dict], info: dict, cand: dict) -> dict:
    ev = Evidence()
    plan = ev.entity("Plan", "Your plan", "target")
    for c in plan_comps[:8]:
        ev.edge(plan, ev.entity("Component", c, "plan"), "INVOLVES")
    for r in risks[:4]:
        fid = ev.entity("FailureMode", r["failure_mode"], "risk")
        for l in r["lessons"][:3]:
            lid = ev.lesson(info[l["number"]], "match")
            ev.edge(lid, fid, "FAILED_BY")
            for m in cand[l["number"]]["comp"][:1]:
                cid = ev.entity("Component", m["plan"], "plan")
                if m["how"] == "same":
                    ev.edge(lid, cid, "INVOLVES")
                else:
                    sub = ev.entity("Component", m["lesson"])
                    ev.edge(lid, sub, "INVOLVES")
                    ev.edge(sub, cid, "KIND_OF") if m["how"] == "narrower" else ev.edge(cid, sub, "KIND_OF")
            if not cand[l["number"]]["comp"]:
                ev.edge(plan, lid, "SIMILAR TEXT", score=round(cand[l["number"]]["vec"], 2))
    return ev.dump()
