"""MCP server: the Hindsight tools for any MCP client (Claude Code, Claude Desktop, IDE agents).

stdio:  python -m app.mcp_server
HTTP:   mounted by app.server at /mcp, e.g. claude mcp add --transport http hindsight http://localhost:8000/mcp/
"""
import json
import os

import anyio
from mcp.server.fastmcp import FastMCP
from mcp.server.transport_security import TransportSecuritySettings
from mcp.types import ToolAnnotations

from . import graph_tools as gt
from .premortem import premortem as _premortem

_hosts = ["localhost", "localhost:*", "127.0.0.1", "127.0.0.1:*"]
for _h in filter(None, os.getenv("MCP_ALLOWED_HOSTS", "").split(",")):
    _hosts += [_h.strip(), f"{_h.strip()}:*"]
_security = TransportSecuritySettings(enable_dns_rebinding_protection=True, allowed_hosts=_hosts,
                                      allowed_origins=[f"http://{h}" for h in _hosts if "*" not in h])

mcp = FastMCP(
    "hindsight",
    instructions=("NASA Lessons Learned (LLIS) as a Relate graph. Call premortem with a plan, design or procedure to get "
                  "the past lessons that apply, the likely failure modes, silos and recurrences. Cite lessons as LLIS-<number>."),
    stateless_http=True, streamable_http_path="/", transport_security=_security,
)
READ_ONLY = ToolAnnotations(readOnlyHint=True, destructiveHint=False, idempotentHint=True, openWorldHint=False)


async def _call(fn, *args):
    """Graph tools block on the query worker: run them in a thread so a slow query never freezes the event loop."""
    out = await anyio.to_thread.run_sync(lambda: fn(*args))
    if isinstance(out, dict):
        out = {k: v for k, v in out.items() if k != "graph"}
    return json.loads(json.dumps(out, default=str))


@mcp.tool(annotations=READ_ONLY)
async def premortem(plan: str, as_of: str | None = None) -> dict:
    """Pre-mortem for a mission plan, design review or procedure: past NASA lessons that apply (graph + vector match),
    rolled up into likely failure modes, with silo and unverified-fix warnings. as_of=YYYY-MM-DD limits to older lessons."""
    return await _call(_premortem, plan, as_of)


@mcp.tool(annotations=READ_ONLY)
async def search_lessons(query: str, limit: int = 10, center: str | None = None, as_of: str | None = None) -> dict:
    """Hybrid full-text + vector search over NASA lessons. center e.g. 'JPL'."""
    return await _call(gt.search_lessons, query, limit, center, as_of)


@mcp.tool(annotations=READ_ONLY)
async def get_lesson(lesson: str) -> dict:
    """Full text and graph context of one lesson (number or title words)."""
    return await _call(gt.get_lesson, lesson)


@mcp.tool(annotations=READ_ONLY)
async def find_silos(component: str | None = None, subsystem: str | None = None, min_centers: int = 3, limit: int = 12) -> dict:
    """Problems learned separately at several centres whose lessons never reference each other."""
    return await _call(gt.find_silos, component, subsystem, min_centers, limit)


@mcp.tool(annotations=READ_ONLY)
async def find_recurrences(component: str | None = None, failure_mode: str | None = None, limit: int = 12) -> dict:
    """An earlier lesson with no verified fix, then a later mishap with the same component and failure mode."""
    return await _call(gt.find_recurrences, component, failure_mode, limit)


@mcp.tool(annotations=READ_ONLY)
async def component_profile(component: str) -> dict:
    """What has gone wrong with a kind of component across NASA (e.g. 'connector', 'battery')."""
    return await _call(gt.component_profile, component)


@mcp.tool(annotations=READ_ONLY)
async def mission_profile(mission: str) -> dict:
    """Lessons about a named mission and other missions that later hit the same failure modes."""
    return await _call(gt.mission_profile, mission)


@mcp.tool(annotations=READ_ONLY)
async def connection_path(a: str, b: str, max_len: int = 5) -> dict:
    """Shortest path between two lessons, missions or components."""
    return await _call(gt.connection_path, a, b, max_len)


@mcp.tool(annotations=READ_ONLY)
async def run_cypher(query: str) -> dict:
    """Read-only Cypher over the lessons graph (checked by Relate's classifier, max 50 rows). Schema:
    (:Lesson)-[:FROM]->(:Center), -[:INVOLVES]->(:Component), -[:FAILED_BY]->(:FailureMode), -[:AFFECTS]->(:Subsystem),
    -[:DURING]->(:Phase), -[:ABOUT]->(:Mission), -[:REFERENCES]->(:Lesson); (:Component)-[:KIND_OF]->(:Component)."""
    return await _call(gt.run_cypher, query)


if __name__ == "__main__":
    mcp.run()
