"""Graph tools over the NASA lessons graph (data/lessons.rl).

Every tool returns JSON-able dicts. Tools that explain themselves also return
`graph`: {nodes, edges}, the exact sub-graph they reasoned over, for the UI to draw.
"""
from __future__ import annotations

import re
from collections import Counter

from app import llm
from app.relate_db import DATE_RE, MAX_ROWS, guarded_read, ro

LESSON = ("l.number AS number, l.title AS title, l.center AS center, l.year AS year, l.date AS date, "
          "l.event_type AS event_type, l.consequence AS consequence, l.risk AS risk, l.check AS check, "
          "l.url AS url, l.recurrence_control AS recurrence_control")
SEVERE = ["Injury or fatality", "Loss of mission or vehicle"]


class Evidence:
    """Accumulates the nodes and edges a tool reasoned over, for the UI graph."""

    def __init__(self) -> None:
        self.nodes: dict[str, dict] = {}
        self.edges: dict[tuple, dict] = {}

    def lesson(self, r: dict, role: str | None = None) -> str:
        nid = f"L{r['number']}"
        n = self.nodes.setdefault(nid, {"id": nid, "type": "Lesson", "label": r.get("title") or r["number"],
                                        "number": r["number"], "center": r.get("center"), "year": r.get("year"),
                                        "consequence": r.get("consequence"),
                                        "recurrence_control": r.get("recurrence_control")})
        if role and not n.get("role"):
            n["role"] = role
        return nid

    def entity(self, kind: str, name: str, role: str | None = None) -> str:
        nid = f"{kind}:{name}"
        n = self.nodes.setdefault(nid, {"id": nid, "type": kind, "label": name})
        if role and not n.get("role"):
            n["role"] = role
        return nid

    def edge(self, a: str, b: str, label: str, **kw) -> None:
        self.edges[(a, b, label)] = {"from": a, "to": b, "label": label, **kw}

    def dump(self) -> dict:
        return {"nodes": list(self.nodes.values()), "edges": list(self.edges.values())}


def _ft(text: str) -> str:
    """Words for a full-text search; or/not/near are operators in Relate, so drop them."""
    stop = {"the", "of", "and", "in", "to", "for", "on", "by", "is", "was", "a", "an", "or", "not", "near", "with"}
    return " ".join([w for w in re.findall(r"[A-Za-z0-9-]{2,}", text or "") if w.lower() not in stop][:10])


def _asof(as_of: str | None) -> str | None:
    if as_of and not DATE_RE.match(as_of):
        raise ValueError("as_of must be YYYY-MM-DD")
    return as_of or None


# ---------------------------------------------------------------- search

def search_lessons(query: str, limit: int = 10, center: str | None = None, as_of: str | None = None) -> dict:
    """Hybrid search: full-text and vector (Gemini embedding) results fused by reciprocal rank.
    Optional centre filter (e.g. 'JPL') and as_of date (only lessons dated before it)."""
    limit, as_of = max(1, min(int(limit), 25)), _asof(as_of)
    where = ("WHERE ($center IS NULL OR l.center = $center) AND ($asof IS NULL OR l.date < $asof)")
    p = {"center": (center or "").upper() or None, "asof": as_of}
    ranked: dict[str, float] = {}
    rows: dict[str, dict] = {}
    q = _ft(query)
    if q:
        for i, r in enumerate(ro(f"MATCH (l:Lesson) SEARCH l IN (FULLTEXT INDEX lesson_ft FOR $q LIMIT 200) SCORE AS s "
                                 f"{where} RETURN {LESSON} ORDER BY s DESC LIMIT 50", {**p, "q": q})):
            ranked[r["number"]] = ranked.get(r["number"], 0) + 1 / (60 + i)
            rows[r["number"]] = r
    vec = llm.embed_query(query)
    if vec:
        for i, r in enumerate(ro(f"MATCH (l:Lesson) SEARCH l IN (VECTOR INDEX lesson_vec FOR $v LIMIT 200) SCORE AS s "
                                 f"{where} RETURN {LESSON}, s ORDER BY s DESC LIMIT 50", {**p, "v": list(vec)})):
            ranked[r["number"]] = ranked.get(r["number"], 0) + 1 / (60 + i)
            rows[r["number"]] = {k: v for k, v in r.items() if k != "s"}
    top = sorted(ranked, key=ranked.get, reverse=True)[:limit]
    return {"query": query, "mode": "hybrid" if vec else "full-text", "results": [rows[n] for n in top]}


def _resolve_lesson(ref: str) -> dict | None:
    m = re.search(r"\d{1,6}", str(ref))
    if m:
        hit = ro(f"MATCH (l:Lesson {{number: $n}}) RETURN {LESSON}", {"n": m.group(0)})
        if hit:
            return hit[0]
    res = search_lessons(str(ref), limit=1).get("results")
    return res[0] if res else None


def get_lesson(lesson: str) -> dict:
    """Full text and graph context of one lesson: its tags, and the lessons elsewhere that share its
    component and failure mode (with whether they reference each other)."""
    r = _resolve_lesson(lesson)
    if not r:
        return {"error": f"No lesson matches '{lesson}'."}
    n = r["number"]
    full = ro("MATCH (l:Lesson {number: $n}) RETURN l.abstract AS abstract, l.driving_event AS driving_event, "
              "l.lesson AS lesson, l.recommendation AS recommendation, l.evidence AS evidence, "
              "l.repeat_of_earlier AS repeat_of_earlier, l.repeat_quote AS repeat_quote", {"n": n})[0]
    tags = ro("MATCH (l:Lesson {number: $n})-[r]->(x) WHERE type(r) <> 'REFERENCES' "
              "RETURN type(r) AS rel, coalesce(x.name, x.abr) AS name", {"n": n})
    kin = ro(f"""MATCH (me:Lesson {{number: $n}})-[:INVOLVES]->(c:Component)<-[:INVOLVES]-(l:Lesson),
                       (me)-[:FAILED_BY]->(f:FailureMode)<-[:FAILED_BY]-(l)
                 OPTIONAL MATCH (me)-[ref:REFERENCES]-(l)
                 RETURN {LESSON}, collect(DISTINCT c.name) AS components, collect(DISTINCT f.name) AS failures,
                        count(ref) > 0 AS linked
                 ORDER BY l.year LIMIT 12""", {"n": n})
    by_rel: dict[str, list[str]] = {}
    for t in tags:
        by_rel.setdefault(t["rel"], []).append(t["name"])
    ev = Evidence()
    me = ev.lesson(r, "target")
    for rel in ("INVOLVES", "FAILED_BY"):
        for name in by_rel.get(rel, []):
            ev.edge(me, ev.entity("Component" if rel == "INVOLVES" else "FailureMode", name), rel)
    for k in kin:
        other = ev.lesson(k, "same-center" if k["center"] == r["center"] else "other-center")
        for c in k["components"]:
            ev.edge(other, ev.entity("Component", c), "INVOLVES")
        for f in k["failures"]:
            ev.edge(other, ev.entity("FailureMode", f), "FAILED_BY")
    return {"lesson": {**r, **full}, "tags": by_rel, "related": kin, "graph": ev.dump()}


# ---------------------------------------------------------------- the graph-only questions

def _spread(rows: list[dict], cap: int) -> list[dict]:
    """Pick up to `cap` lessons so every centre shows up: round-robin over centres, earliest first, then sort by year."""
    by: dict[str, list[dict]] = {}
    for r in sorted(rows, key=lambda r: r["year"]):
        by.setdefault(r["center"], []).append(r)
    out: list[dict] = []
    while len(out) < cap and any(by.values()):
        for c in list(by):
            if by[c] and len(out) < cap:
                out.append(by[c].pop(0))
    return sorted(out, key=lambda r: r["year"])


def find_silos(component: str | None = None, subsystem: str | None = None, min_centers: int = 3,
               limit: int = 12) -> dict:
    """Problems learned separately at several NASA centres whose lessons never reference each other.
    A silo is a (component, failure mode) pair with lessons from >= min_centers centres and few or no
    REFERENCES edges between those lessons. Rolls narrower components up (check valve -> valve)."""
    min_centers, limit = max(2, min(int(min_centers), 10)), max(1, min(int(limit), 30))
    rows = ro("""
        MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)
        WHERE $component IS NULL OR c.name = $component
        MATCH (l)-[:FAILED_BY]->(f:FailureMode)
        OPTIONAL MATCH (c)-[:PART_OF]->(s:Subsystem)
        WITH c, f, s, l
        WHERE $subsystem IS NULL OR s.name = $subsystem
        WITH c, f, collect(DISTINCT l.center) AS centers, collect(DISTINCT l.number) AS lessons,
             collect(DISTINCT {number: l.number, center: l.center, year: l.year, title: l.title,
                               consequence: l.consequence}) AS rows, min(l.year) AS first, max(l.year) AS last
        WHERE size(centers) >= $min
        OPTIONAL MATCH (a:Lesson)-[x:REFERENCES]->(b:Lesson) WHERE a.number IN lessons AND b.number IN lessons
        WITH c, f, centers, lessons, rows, first, last, count(x) AS links
        RETURN c.name AS component, f.name AS failure_mode, centers, size(centers) AS n_centers,
               size(lessons) AS n_lessons, lessons, rows, first, last, links
        ORDER BY n_centers DESC, n_lessons DESC, last - first DESC LIMIT $limit""",
              {"component": _component(component) if component else None, "subsystem": subsystem,
               "min": min_centers, "limit": limit})
    ev = Evidence()
    for s in rows[:4]:
        c, f = ev.entity("Component", s["component"], "hub"), ev.entity("FailureMode", s["failure_mode"], "hub")
        for r in ro(f"MATCH (l:Lesson) WHERE l.number IN $ns RETURN {LESSON} ORDER BY l.year", {"ns": s["lessons"][:8]}):
            n = ev.lesson(r, "silo")
            ev.edge(n, c, "INVOLVES")
            ev.edge(n, f, "FAILED_BY")
            ev.edge(n, ev.entity("Center", r["center"]), "FROM")
    for s in rows:
        s["lessons"] = _spread(s.pop("rows"), 24)
    return {"silos": rows, "graph": ev.dump(),
            "note": "links = REFERENCES edges among these lessons; 0 means every centre wrote it up on its own."}


def find_recurrences(component: str | None = None, failure_mode: str | None = None, limit: int = 12) -> dict:
    """Problems that happened again: an earlier lesson with NO documented evidence that its fix worked
    (LLIS 'evidence of recurrence control'), followed years later by an actual mishap with the same
    component and failure mode."""
    limit = max(1, min(int(limit), 30))
    rows = ro(f"""
        MATCH (a:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)<-[:KIND_OF*0..1]-(:Component)<-[:INVOLVES]-(b:Lesson)
        WHERE a.year < b.year AND NOT a.recurrence_control AND b.event_type = 'Actual mishap or anomaly'
          AND ($component IS NULL OR c.name = $component)
        MATCH (a)-[:FAILED_BY]->(f:FailureMode)<-[:FAILED_BY]-(b)
        WHERE $failure IS NULL OR f.name = $failure
        WITH a, b, collect(DISTINCT c.name) AS components, collect(DISTINCT f.name) AS failures
        OPTIONAL MATCH (b)-[ref:REFERENCES]->(a)
        RETURN a.number AS earlier, a.title AS earlier_title, a.center AS earlier_center, a.year AS earlier_year,
               b.number AS later, b.title AS later_title, b.center AS later_center, b.year AS later_year,
               b.consequence AS later_consequence, components, failures, count(ref) > 0 AS later_cites_earlier
        ORDER BY CASE WHEN b.consequence IN $severe THEN 0 ELSE 1 END, size(failures) DESC, b.year - a.year DESC
        LIMIT $limit""", {"component": _component(component) if component else None, "failure": failure_mode,
                          "severe": SEVERE, "limit": limit})
    ev = Evidence()
    for r in rows[:6]:
        a = ev.lesson({"number": r["earlier"], "title": r["earlier_title"], "center": r["earlier_center"],
                       "year": r["earlier_year"], "recurrence_control": False}, "earlier")
        b = ev.lesson({"number": r["later"], "title": r["later_title"], "center": r["later_center"],
                       "year": r["later_year"], "consequence": r["later_consequence"]}, "later")
        for c in r["components"][:2]:
            cid = ev.entity("Component", c, "hub")
            ev.edge(a, cid, "INVOLVES")
            ev.edge(b, cid, "INVOLVES")
        for f in r["failures"][:2]:
            fid = ev.entity("FailureMode", f, "hub")
            ev.edge(a, fid, "FAILED_BY")
            ev.edge(b, fid, "FAILED_BY")
        ev.edge(a, b, "RECURRED", years=r["later_year"] - r["earlier_year"])
    return {"recurrences": rows, "graph": ev.dump()}


# ---------------------------------------------------------------- profiles

def _component(name: str) -> str:
    from pipeline.normalise import component_name
    n = component_name(name) or name.lower().strip()
    if ro("MATCH (c:Component {name: $n}) RETURN c.name AS n", {"n": n}):
        return n
    hits = ro("MATCH (c:Component) SEARCH c IN (FULLTEXT INDEX component_ft FOR $q LIMIT 5) SCORE AS s "
              "RETURN c.name AS n ORDER BY s DESC, c.lessons DESC", {"q": _ft(name) or n})
    return next((h["n"] for h in hits if _close(name, h["n"])), n)


def _close(asked: str, found: str) -> bool:
    """A full-text hit counts only if it shares most of the asked words (stops 'Mars Climate Orbiter' -> 'Mars Observer')."""
    a = {w.rstrip("s") for w in re.findall(r"[a-z0-9]+", asked.lower())}
    f = {w.rstrip("s") for w in re.findall(r"[a-z0-9]+", found.lower())}
    return bool(a) and len(a & f) / len(a) >= 0.67


def component_profile(component: str) -> dict:
    """What has gone wrong with a kind of component (e.g. 'connector', 'battery', 'o-ring') across NASA:
    failure modes by number of centres, the subsystem it belongs to, broader and narrower components."""
    c = _component(component)
    modes = ro("""MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component {name: $c})
                  MATCH (l)-[:FAILED_BY]->(f:FailureMode)
                  RETURN f.name AS failure_mode, count(DISTINCT l) AS lessons, collect(DISTINCT l.center) AS centers,
                         min(l.year) AS first, max(l.year) AS last
                  ORDER BY size(centers) DESC, lessons DESC LIMIT 10""", {"c": c})
    if not modes:
        return {"error": f"No lessons involve a component called '{component}'."}
    family = ro("""MATCH (c:Component {name: $c})
                   OPTIONAL MATCH (c)-[:PART_OF]->(s:Subsystem)
                   OPTIONAL MATCH (c)-[:KIND_OF]->(up:Component)
                   OPTIONAL MATCH (down:Component)-[:KIND_OF]->(c)
                   RETURN s.name AS subsystem, up.name AS broader, collect(DISTINCT down.name)[..12] AS narrower""",
                {"c": c})[0]
    worst = ro(f"""MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component {{name: $c}})
                   WHERE l.event_type = 'Actual mishap or anomaly'
                   RETURN {LESSON} ORDER BY CASE WHEN l.consequence IN $severe THEN 0 ELSE 1 END, l.year DESC LIMIT 6""",
               {"c": c, "severe": SEVERE})
    ev = Evidence()
    cid = ev.entity("Component", c, "target")
    for m in modes[:6]:
        ev.edge(cid, ev.entity("FailureMode", m["failure_mode"]), "FAILS_BY", lessons=m["lessons"])
    for w in worst:
        ev.edge(ev.lesson(w, "mishap"), cid, "INVOLVES")
    return {"component": c, **family, "failure_modes": modes, "worst_mishaps": worst, "graph": ev.dump()}


def _mission(name: str) -> str | None:
    from pipeline.normalise import mission_name
    n = mission_name(name) or name
    if ro("MATCH (m:Mission {name: $n}) RETURN m.name AS n", {"n": n}):
        return n
    hits = ro("MATCH (m:Mission) SEARCH m IN (FULLTEXT INDEX mission_ft FOR $q LIMIT 5) SCORE AS s "
              "RETURN m.name AS n ORDER BY s DESC, m.lessons DESC", {"q": _ft(name) or n})
    return next((h["n"] for h in hits if _close(name, h["n"])), None)


def suggest(q: str = "", limit: int = 6) -> dict:
    """Components and missions to centre the graph on: full-text matches for `q`, or the most-documented ones."""
    limit = max(1, min(int(limit), 10))
    q = (q or "").strip().lower()[:60]
    if not q:
        comps = ro("MATCH (c:Component) RETURN c.name AS name, c.lessons AS lessons ORDER BY c.lessons DESC LIMIT $k", {"k": limit})
        miss = ro("MATCH (m:Mission) RETURN m.name AS name, m.lessons AS lessons ORDER BY m.lessons DESC LIMIT $k", {"k": limit})
        return {"components": comps, "missions": miss}

    def pick(label: str, index: str) -> list[dict]:
        # Substring first (so "valv" finds "valve" while typing), then full-text matches on whole words.
        rows = ro(f"MATCH (n:{label}) WHERE toLower(n.name) CONTAINS $q RETURN n.name AS name, n.lessons AS lessons "
                  "ORDER BY n.lessons DESC LIMIT $k", {"q": q, "k": limit})
        words = _ft(q)
        if len(rows) < limit and words:
            seen = {r["name"] for r in rows}
            more = ro(f"MATCH (n:{label}) SEARCH n IN (FULLTEXT INDEX {index} FOR $w LIMIT 20) SCORE AS s "
                      "RETURN n.name AS name, n.lessons AS lessons ORDER BY s DESC", {"w": words})
            rows += [r for r in more if r["name"] not in seen][: limit - len(rows)]
        return rows

    comps, miss = pick("Component", "component_ft"), pick("Mission", "mission_ft")
    return {"components": comps, "missions": miss}


def neighbourhood(component: str | None = None, mission: str | None = None, limit: int = 24) -> dict:
    """The graph around one component or mission, for the Graph page: its lessons, what failed, where it was learned,
    which missions they concern, and any REFERENCES between them. Every centre and failure mode is a real node."""
    limit = max(4, min(int(limit), 40))
    if mission:
        m = _mission(mission)
        if not m:
            return {"error": f"No mission called '{mission}' in the graph."}
        focus = {"type": "Mission", "name": m}
        lessons = ro(f"MATCH (l:Lesson)-[:ABOUT]->(:Mission {{name: $m}}) RETURN {LESSON} ORDER BY l.year LIMIT 200",
                     {"m": m})
    else:
        c = _component(component or "battery")
        focus = {"type": "Component", "name": c}
        lessons = ro(f"""MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(:Component {{name: $c}})
                         RETURN DISTINCT {LESSON} ORDER BY l.year LIMIT 200""", {"c": c})
    lessons = _spread(lessons, limit)  # every centre shows up, not just the earliest years
    ev = Evidence()
    hub = ev.entity(focus["type"], focus["name"], "target")
    ns = [r["number"] for r in lessons]
    for r in lessons:
        n = ev.lesson(r)
        ev.edge(n, hub, "ABOUT" if focus["type"] == "Mission" else "INVOLVES")
        ev.edge(n, ev.entity("Center", r["center"]), "FROM")
    fails = ro("MATCH (l:Lesson)-[:FAILED_BY]->(f:FailureMode) WHERE l.number IN $ns RETURN l.number AS n, f.name AS f",
               {"ns": ns})
    top = [f for f, _ in Counter(r["f"] for r in fails).most_common(8)]
    for r in fails:
        if r["f"] in top:
            ev.edge(f"L{r['n']}", ev.entity("FailureMode", r["f"]), "FAILED_BY")
    if focus["type"] == "Component":
        about = ro("MATCH (l:Lesson)-[:ABOUT]->(m:Mission) WHERE l.number IN $ns RETURN l.number AS n, m.name AS m",
                   {"ns": ns})
        for m, _ in Counter(r["m"] for r in about).most_common(8):
            for r in about:
                if r["m"] == m:
                    ev.edge(f"L{r['n']}", ev.entity("Mission", m), "ABOUT")
    for r in ro("MATCH (a:Lesson)-[:REFERENCES]->(b:Lesson) WHERE a.number IN $ns AND b.number IN $ns "
                "RETURN a.number AS a, b.number AS b", {"ns": ns}):
        ev.edge(f"L{r['a']}", f"L{r['b']}", "REFERENCES")
    g = ev.dump()
    return {"focus": focus, "graph": g, "lessons": len(ns),
            "centres": len({r["center"] for r in lessons}), "links": sum(e["label"] == "REFERENCES" for e in g["edges"])}


def mission_profile(mission: str) -> dict:
    """Lessons about a named mission or programme (e.g. 'Mars Climate Orbiter', 'Space Shuttle'), its
    failure modes, and other missions that later hit the same failure modes."""
    m = _mission(mission)
    if not m:
        return {"error": f"No mission called '{mission}' in the graph."}
    lessons = ro(f"MATCH (l:Lesson)-[:ABOUT]->(:Mission {{name: $m}}) RETURN {LESSON} ORDER BY l.year LIMIT 25", {"m": m})
    shared = ro("""MATCH (:Mission {name: $m})<-[:ABOUT]-(a:Lesson)-[:FAILED_BY]->(f:FailureMode)<-[:FAILED_BY]-(b:Lesson)-[:ABOUT]->(o:Mission)
                   WHERE o.name <> $m AND b.year >= a.year
                   RETURN f.name AS failure_mode, o.name AS mission, count(DISTINCT b) AS lessons, min(b.year) AS first
                   ORDER BY lessons DESC LIMIT 12""", {"m": m})
    ev = Evidence()
    mid = ev.entity("Mission", m, "target")
    for lr in lessons[:10]:
        ev.edge(ev.lesson(lr), mid, "ABOUT")
    for s in shared[:8]:
        fid = ev.entity("FailureMode", s["failure_mode"], "hub")
        ev.edge(mid, fid, "HAD")
        ev.edge(ev.entity("Mission", s["mission"]), fid, "HAD", lessons=s["lessons"])
    return {"mission": m, "lessons": lessons, "same_failures_elsewhere": shared, "graph": ev.dump()}


def connection_path(a: str, b: str, max_len: int = 5) -> dict:
    """Shortest path between two things in the graph, through components, failure modes, missions,
    subsystems and explicit references (not through centre or directorate hubs, which explain nothing).
    Each side can be a lesson number, a mission name or a component name."""
    max_len = max(1, min(int(max_len), 6))
    ends = [_endpoint(x) for x in (a, b)]
    if None in ends:
        return {"error": f"Could not find '{a if ends[0] is None else b}' as a lesson, mission or component."}
    (la, ka, va), (lb, kb, vb) = ends
    rows = ro(f"""MATCH (x:{la} {{{ka}: $va}}), (y:{lb} {{{kb}: $vb}})
                  MATCH p = shortestPath((x)-[:INVOLVES|FAILED_BY|ABOUT|REFERENCES|KIND_OF|PART_OF|AFFECTS*..{max_len}]-(y))
                  RETURN [n IN nodes(p) | {{label: labels(n)[0], name: coalesce(n.name, n.abr, n.number),
                          title: n.title, center: n.center, year: n.year}}] AS nodes,
                         [r IN relationships(p) | type(r)] AS rels LIMIT 1""", {"va": va, "vb": vb})
    if not rows:
        return {"path": None, "note": f"No path within {max_len} hops."}
    ev, prev = Evidence(), None
    for i, n in enumerate(rows[0]["nodes"]):
        role = "target" if i in (0, len(rows[0]["nodes"]) - 1) else None
        nid = (ev.lesson({"number": n["name"], **n}, role) if n["label"] == "Lesson"
               else ev.entity(n["label"], str(n["name"]), role))
        if prev:
            ev.edge(prev, nid, rows[0]["rels"][i - 1])
        prev = nid
    return {"path": rows[0]["nodes"], "relationships": rows[0]["rels"], "graph": ev.dump()}


def _endpoint(ref: str) -> tuple[str, str, str] | None:
    if re.fullmatch(r"\s*\d{1,6}\s*", str(ref)):
        r = _resolve_lesson(ref)
        return ("Lesson", "number", r["number"]) if r else None
    m = _mission(ref)
    if m and m.lower() == (ref or "").strip().lower() or (m and not _component_exists(ref)):
        return ("Mission", "name", m)
    if _component_exists(ref):
        return ("Component", "name", _component(ref))
    return ("Mission", "name", m) if m else None


def _component_exists(ref: str) -> bool:
    from pipeline.normalise import component_name
    return bool(ro("MATCH (c:Component {name: $n}) RETURN c.name AS n", {"n": component_name(ref) or ref.lower()}))


# ---------------------------------------------------------------- free-form + stats

SCHEMA = """(:Lesson {number, title, center, date 'YYYY-MM-DD', year, event_type, consequence, risk, check, abstract,
  driving_event, lesson, recommendation, evidence, recurrence_control bool, repeat_of_earlier bool, url})
(:Lesson)-[:FROM]->(:Center {abr, name})            (:Lesson)-[:FOR]->(:Directorate {name})
(:Lesson)-[:AFFECTS]->(:Subsystem {name})           (:Lesson)-[:FAILED_BY]->(:FailureMode {name, lessons})
(:Lesson)-[:CAUSED_BY]->(:Cause {name})             (:Lesson)-[:DURING]->(:Phase {name})
(:Lesson)-[:INVOLVES]->(:Component {name, lessons}) (:Lesson)-[:ABOUT]->(:Mission {name, lessons})
(:Lesson)-[:REFERENCES]->(:Lesson)                  (:Component)-[:PART_OF {lessons}]->(:Subsystem)
(:Component)-[:KIND_OF]->(:Component)   e.g. 'check valve' KIND_OF 'valve'
event_type: 'Actual mishap or anomaly' | 'Close call' | 'Best practice or guideline'"""


def run_cypher(query: str) -> dict:
    """Run a READ-ONLY Cypher query for questions the other tools do not cover. Max 50 rows."""
    try:
        rows = guarded_read(query)
    except Exception as e:
        return {"error": str(e), "schema": SCHEMA}
    out = [{k: (v if isinstance(v, (int, float, str, bool, type(None), list, dict)) else str(v)[:400])
            for k, v in r.items()} for r in rows[:MAX_ROWS]]
    return {"rows": out, "truncated": len(rows) > MAX_ROWS}


def stats() -> dict:
    """Size of the graph and the vocabularies (subsystems, failure modes, centres)."""
    counts = {lbl: ro(f"MATCH (x:{lbl}) RETURN count(x) AS n")[0]["n"]
              for lbl in ("Lesson", "Center", "Subsystem", "FailureMode", "Component", "Mission")}
    return {"counts": counts,
            "centers": ro("MATCH (c:Center)<-[:FROM]-(l) RETURN c.abr AS abr, c.name AS name, count(l) AS lessons "
                          "ORDER BY lessons DESC"),
            "failure_modes": ro("MATCH (f:FailureMode) RETURN f.name AS name, f.lessons AS lessons ORDER BY lessons DESC"),
            "subsystems": [r["name"] for r in ro("MATCH (s:Subsystem) RETURN s.name AS name ORDER BY name")],
            "years": ro("MATCH (l:Lesson) WHERE l.year > 0 RETURN min(l.year) AS first, max(l.year) AS last")[0],
            "schema": SCHEMA}
