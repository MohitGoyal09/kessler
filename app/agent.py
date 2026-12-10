"""Hindsight agent: Gemini + Relate graph tools over NASA's lessons learned, streamed as events.

Events yielded by `run()`:
  {"type":"tool_call", "id", "name", "input"}
  {"type":"tool_result", "id", "name", "summary", "graph"?, "queries"?, "premortem"?}
  {"type":"text", "delta"}
  {"type":"done", "graph", "usage"}
  {"type":"error", "message"}
"""
import json
import os
import time

from google import genai
from google.genai import errors, types

from .graph_tools import SCHEMA, stats
from .relate_db import with_queries
from .tools import TOOLS

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
MAX_STEPS = int(os.getenv("AGENT_MAX_STEPS", 8))

ASOF = {"type": "string", "description": "Optional date YYYY-MM-DD: only use lessons written before it."}
TOOL_SPECS = [
    {"name": "premortem", "description": "THE core tool. Pre-mortem for a mission plan, design review, test or operations procedure: finds the past NASA lessons that apply (graph match on components, subsystems, phases and programmes, plus vector similarity), rolls them up into the most likely failure modes, and flags silos (the same problem learned separately at 3+ centres, never linked) and unverified fixes that recurred. Use whenever the user describes or pastes a plan, design or procedure.",
     "input_schema": {"type": "object", "properties": {"plan": {"type": "string", "description": "The full plan text as the user gave it."}, "as_of": ASOF}, "required": ["plan"]}},
    {"name": "search_lessons", "description": "Hybrid (full-text + vector) search over the lessons. Use to find lessons on a topic or to identify a lesson the user named loosely.",
     "input_schema": {"type": "object", "properties": {"query": {"type": "string"}, "limit": {"type": "integer", "default": 10},
                                                         "center": {"type": "string", "description": "Centre code, e.g. JPL, KSC, GSFC, JSC, MSFC"}, "as_of": ASOF}, "required": ["query"]}},
    {"name": "get_lesson", "description": "Full text of one lesson (driving event, lesson, recommendation, evidence of recurrence control), its graph tags, and lessons at other centres with the same component and failure mode.",
     "input_schema": {"type": "object", "properties": {"lesson": {"type": "string", "description": "Lesson number (e.g. '641') or title words"}}, "required": ["lesson"]}},
    {"name": "find_silos", "description": "Problems learned separately at several NASA centres whose lessons never reference each other: (component, failure mode) pairs with lessons from >= min_centers centres and no REFERENCES between them.",
     "input_schema": {"type": "object", "properties": {"component": {"type": "string"}, "subsystem": {"type": "string"}, "min_centers": {"type": "integer", "default": 3}, "limit": {"type": "integer", "default": 12}}}},
    {"name": "find_recurrences", "description": "Problems that happened again: an earlier lesson with no documented evidence its fix worked, then a later actual mishap with the same component and failure mode.",
     "input_schema": {"type": "object", "properties": {"component": {"type": "string"}, "failure_mode": {"type": "string"}, "limit": {"type": "integer", "default": 12}}}},
    {"name": "component_profile", "description": "Everything that has gone wrong with a kind of component (e.g. 'connector', 'battery', 'o-ring', 'flight software') across NASA: failure modes by number of centres, worst mishaps, broader and narrower components.",
     "input_schema": {"type": "object", "properties": {"component": {"type": "string"}}, "required": ["component"]}},
    {"name": "mission_profile", "description": "Lessons about a named mission or programme (e.g. 'Mars Climate Orbiter', 'Space Shuttle', 'Genesis') and other missions that later hit the same failure modes.",
     "input_schema": {"type": "object", "properties": {"mission": {"type": "string"}}, "required": ["mission"]}},
    {"name": "connection_path", "description": "Shortest path between two lessons, missions or components through shared components, failure modes and references. Use to explain how two problems are connected.",
     "input_schema": {"type": "object", "properties": {"a": {"type": "string"}, "b": {"type": "string"}, "max_len": {"type": "integer", "default": 5}}, "required": ["a", "b"]}},
    {"name": "run_cypher", "description": "Run a READ-ONLY Cypher query for questions the other tools cannot answer (aggregations, custom traversals). Max 50 rows. Schema:\n" + SCHEMA,
     "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
]


def system_prompt():
    s = stats()
    c = s["counts"]
    return f"""You are Hindsight, a pre-mortem and lessons-learned research agent for spaceflight engineers.
Your knowledge comes from a Relate graph of NASA's public Lessons Learned Information System (LLIS): {c['Lesson']} lessons
from {s['years']['first']}-{s['years']['last']}, written at {c['Center']} centres, tagged with {c['Component']} components,
{c['FailureMode']} failure modes, subsystems, phases and {c['Mission']} named missions.

How to work:
- Ground every claim in a tool result and cite lessons as **LLIS-<number>** (centre, year), e.g. **LLIS-641** (HQ, 1999).
- When the user describes or pastes a plan, design, test or procedure, call premortem once with the full text first.
- The graph's unique value: say when a risk is a SILO (learned at several centres, lessons never linked) or a
  RECURRENCE (an earlier fix was never verified and the problem happened again). Name the centres and years.
- Explain why a lesson applies: the shared component, subsystem or phase from the tool's "why" list.
- Never invent lesson numbers. If the graph has nothing relevant, say so.

Answer format (markdown):
1. One-line bottom line first.
2. The top risks as a short numbered list: risk, the 1-2 lessons behind it (LLIS number, centre, year), and the check to do.
3. Silo and recurrence warnings, if any.
Be concise. Use plain markdown only (no LaTeX). The UI already draws the evidence graph from your tool results."""


def _summary(name, result):
    if not isinstance(result, dict):
        return str(result)[:200]
    if "error" in result:
        return "error: " + result["error"]
    if name == "premortem":
        return f"{len(result.get('risks', []))} risks from {len(result.get('lessons', []))} lessons"
    for k in ("results", "silos", "recurrences", "failure_modes", "lessons", "rows"):
        if k in result:
            return f"{len(result[k])} {k.replace('_', ' ')}"
    if name == "get_lesson":
        return f"LLIS-{result['lesson']['number']}: {result['lesson']['title']}"
    if name == "connection_path":
        return f"{len(result.get('path') or [])} nodes"
    return "ok"


def _merge(acc, g):
    if not g:
        return
    for n in g.get("nodes", []):
        cur = acc["nodes"].get(n["id"])
        if not cur or (n.get("role") and not cur.get("role")):
            acc["nodes"][n["id"]] = {**(cur or {}), **n}
    for e in g.get("edges", []):
        acc["edges"][(e["from"], e["to"], e["label"])] = e


def _tools():
    decls = [types.FunctionDeclaration(name=t["name"], description=t["description"], parameters_json_schema=t["input_schema"])
             for t in TOOL_SPECS]
    return [types.Tool(function_declarations=decls)]


def run(messages):
    """messages: list of {role, content(str)} from the UI conversation."""
    evidence = {"nodes": {}, "edges": {}}
    usage = {"input_tokens": 0, "output_tokens": 0}
    try:
        convo = [types.Content(role="model" if m["role"] == "assistant" else "user", parts=[types.Part(text=str(m["content"]))])
                 for m in messages if m.get("content")]
        client = genai.Client()  # reads GEMINI_API_KEY
        config = types.GenerateContentConfig(
            system_instruction=system_prompt(), tools=_tools(), max_output_tokens=8192,  # includes thinking tokens on Gemini 3 models
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True))
        for _ in range(MAX_STEPS):
            parts, calls, said, meta, finish = [], [], False, None, None
            for chunk in client.models.generate_content_stream(model=MODEL, contents=convo, config=config):
                meta = chunk.usage_metadata or meta  # cumulative per call: keep the last one
                cand = chunk.candidates[0] if chunk.candidates else None
                finish = (cand.finish_reason if cand and cand.finish_reason else finish)
                for part in (cand.content.parts or []) if cand and cand.content else []:
                    parts.append(part)  # keep every part (incl. thought signatures) to send back unchanged
                    if part.function_call:
                        calls.append(part.function_call)
                    elif part.text and not part.thought:
                        said = said or bool(part.text.strip())
                        yield {"type": "text", "delta": part.text}
            if meta:  # each step is billed separately: sum across steps, thinking counts as output
                usage["input_tokens"] += meta.prompt_token_count or 0
                usage["output_tokens"] += (meta.candidates_token_count or 0) + (meta.thoughts_token_count or 0)
            convo.append(types.Content(role="model", parts=parts))
            if not calls:
                if not said and not any(p.text for p in parts if p.text and not p.thought):
                    yield {"type": "error", "message": f"Gemini returned no answer (finish reason: {finish}). Try rephrasing."}
                    return
                break
            responses = []
            for i, fc in enumerate(calls):
                cid = fc.id or f"{fc.name}-{i}"
                args = dict(fc.args or {})
                yield {"type": "tool_call", "id": cid, "name": fc.name, "input": args}
                fn = TOOLS.get(fc.name)
                started = time.perf_counter()
                try:
                    out = with_queries(fn, **args) if fn else {"error": f"unknown tool {fc.name}"}
                except Exception as e:  # surface tool errors to the model
                    out = {"error": f"{type(e).__name__}: {e}"}
                g = out.pop("graph", None) if isinstance(out, dict) else None
                queries = out.pop("queries", None) if isinstance(out, dict) else None  # for the UI, not the model
                _merge(evidence, g)
                res_ev = {"type": "tool_result", "id": cid, "name": fc.name, "summary": _summary(fc.name, out), "graph": g,
                          "queries": queries, "ms": round((time.perf_counter() - started) * 1000)}
                if fc.name == "premortem" and isinstance(out, dict) and "risks" in out:
                    res_ev["premortem"] = {**out, "graph": g}
                yield res_ev
                text = json.dumps(out, default=str)
                payload = json.loads(text) if len(text) <= 30000 else {"truncated": text[:30000]}
                responses.append(types.Part.from_function_response(name=fc.name, id=fc.id, response={"result": payload}))
            convo.append(types.Content(role="user", parts=responses))
            if said:
                yield {"type": "text", "delta": "\n\n"}
        else:  # step limit reached: one last turn with tool calls switched off, so the user still gets an answer
            final = config.model_copy(update={"tool_config": types.ToolConfig(
                function_calling_config=types.FunctionCallingConfig(mode="NONE"))})
            convo.append(types.Content(role="user", parts=[types.Part(
                text="Tool budget used up. Answer now from the tool results above, in the required format.")]))
            meta = None
            for chunk in client.models.generate_content_stream(model=MODEL, contents=convo, config=final):
                meta = chunk.usage_metadata or meta
                cand = chunk.candidates[0] if chunk.candidates else None
                for part in (cand.content.parts or []) if cand and cand.content else []:
                    if part.text and not part.thought:
                        yield {"type": "text", "delta": part.text}
            if meta:
                usage["input_tokens"] += meta.prompt_token_count or 0
                usage["output_tokens"] += (meta.candidates_token_count or 0) + (meta.thoughts_token_count or 0)
        yield {"type": "done", "graph": {"nodes": list(evidence["nodes"].values()), "edges": list(evidence["edges"].values())}, "usage": usage}
    except errors.APIError as e:
        yield {"type": "error", "message": f"Gemini API error: {e}"}
    except Exception as e:
        yield {"type": "error", "message": f"{type(e).__name__}: {e}"}
