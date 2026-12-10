"""Graph tools against the committed store data/lessons.rl (no API key needed: Gemini is switched off here)."""
import pytest

from app import graph_tools as g
from app import llm
from app import premortem as pm
from pipeline.normalise import component_name, kind_of, mission_name


@pytest.fixture(autouse=True)
def no_gemini(monkeypatch):
    monkeypatch.setattr(llm, "has_key", lambda: False)
    llm.embed_query.cache_clear()


def test_normalise_merges_spellings():
    assert component_name("Wiring Harnesses") == "wire harness"
    assert component_name("O Rings") == "o-ring"
    assert component_name("J3 connector 12") == ""
    assert mission_name("STS-131") == "Space Shuttle"
    assert mission_name("Constellation Program") == "Constellation"
    assert kind_of("check valve", {"valve"}) == "valve"


def test_silos_span_three_centres_with_no_links():
    silos = g.find_silos(limit=10)["silos"]
    assert silos, "the graph should contain silos"
    for s in silos:
        assert s["n_centers"] >= 3 and len(set(s["centers"])) == s["n_centers"]
        assert s["links"] == 0 or s["links"] < s["n_lessons"]
        assert s["first"] <= s["last"]


def test_recurrences_go_forward_in_time_from_an_unverified_fix():
    rows = g.find_recurrences(limit=10)["recurrences"]
    assert rows
    for r in rows:
        assert r["earlier_year"] < r["later_year"]
        earlier = g.get_lesson(r["earlier"])["lesson"]
        assert earlier["recurrence_control"] is False


def test_premortem_without_key_matches_components_by_name():
    plan = ("Battery module test campaign: lithium-ion battery cells are assembled into modules, flight connectors and "
            "wire harness are mated by technicians, then thermal vacuum testing.")
    r = pm.premortem(plan)
    assert r["retrieval"].startswith("graph only")
    assert "battery" in r["profile"]["components_in_graph"].values()
    assert r["risks"] and all(r2["lessons"] for r2 in r["risks"])
    assert any("battery" in w for risk in r["risks"] for l in risk["lessons"] for w in l["why"])


def test_premortem_as_of_ignores_later_lessons():
    plan = "Battery and connector integration for a spacecraft, with harness mating and thermal testing at the launch site."
    r = pm.premortem(plan, as_of="1995-01-01")
    years = [l["year"] for risk in r["risks"] for l in risk["lessons"]] + [l["year"] for l in r["lessons"]]
    assert years and max(years) <= 1995


def test_premortem_rejects_short_or_bad_input():
    assert "error" in pm.premortem("too short")
    with pytest.raises(ValueError):
        pm.premortem("a plan long enough to pass the length check, about batteries and connectors", as_of="1999/01/01")


def test_run_cypher_is_read_only():
    assert g.run_cypher("MATCH (c:Center) RETURN c.abr LIMIT 2")["rows"]
    for bad in ["CREATE (:X)", "MATCH (l:Lesson) SET l.title = 'x'",
                "LOAD CSV FROM 'file:///etc/passwd' AS r RETURN r",
                "MATCH (c:Center) RETURN c.abr AS `LOAD CSV` // harmless alias, still a read"]:
        out = g.run_cypher(bad)
        if "CREATE" in bad or "SET" in bad or bad.startswith("LOAD"):
            assert "error" in out, bad
        else:
            assert "rows" in out, bad


def test_run_cypher_caps_rows():
    out = g.run_cypher("MATCH (l:Lesson) RETURN l.number")
    assert len(out["rows"]) == 50 and out["truncated"]


def test_mission_lookup_does_not_guess_a_different_mission():
    assert g._mission("Mars Climate Orbiter") == "Mars Climate Orbiter"
    assert g._mission("Totally Unknown Probe 9") is None


def test_spread_keeps_every_centre_in_the_sample():
    from app.graph_tools import _spread

    rows = [{"center": c, "year": y} for c, y in [("A", 1), ("A", 2), ("A", 3), ("B", 5), ("C", 9)]]
    out = _spread(rows, 3)
    assert {r["center"] for r in out} == {"A", "B", "C"}
    assert [r["year"] for r in out] == sorted(r["year"] for r in out)


def test_neighbourhood_graph_spans_centres_and_links_every_lesson():
    from app.graph_tools import neighbourhood

    d = neighbourhood(component="valve", limit=24)
    nodes = {n["id"]: n for n in d["graph"]["nodes"]}
    lessons = [n for n in nodes.values() if n["type"] == "Lesson"]
    assert d["focus"]["type"] == "Component" and len(lessons) == d["lessons"] > 0
    assert d["centres"] >= 5
    assert all(e["from"] in nodes and e["to"] in nodes for e in d["graph"]["edges"])
    assert "error" in neighbourhood(mission="No Such Mission Anywhere")


def test_suggest_matches_partial_words_for_components_and_missions():
    from app.graph_tools import suggest

    assert "valve" in [c["name"] for c in suggest("valv")["components"]]
    assert "Mars Climate Orbiter" in [m["name"] for m in suggest("climate")["missions"]]
    top = suggest("")
    assert top["components"] and top["missions"]
