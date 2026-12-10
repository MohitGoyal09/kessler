"""The tool registry shared by the agent, the HTTP API and the MCP server."""
from app import graph_tools as g
from app.premortem import premortem

TOOLS = {
    "premortem": premortem,
    "search_lessons": g.search_lessons,
    "get_lesson": g.get_lesson,
    "find_silos": g.find_silos,
    "find_recurrences": g.find_recurrences,
    "component_profile": g.component_profile,
    "mission_profile": g.mission_profile,
    "connection_path": g.connection_path,
    "run_cypher": g.run_cypher,
}
