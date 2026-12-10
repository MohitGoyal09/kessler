"""HTTP guards: local hosts only, no cross-site writes."""
import os

os.environ["SKIP_BOOTSTRAP"] = "1"

from fastapi.testclient import TestClient  # noqa: E402

from app.server import app  # noqa: E402

client = TestClient(app, base_url="http://localhost:8000")


def test_foreign_host_is_refused():
    assert client.get("/api/stats", headers={"host": "evil.example"}).status_code == 400


def test_cross_site_post_is_refused():
    r = client.post("/api/premortem", json={"plan": "x"}, headers={"origin": "https://evil.example"})
    assert r.status_code == 403


def test_other_local_port_is_cross_origin():
    r = client.post("/api/premortem", json={"plan": "x"}, headers={"origin": "http://localhost:9999"})
    assert r.status_code == 403


def test_same_origin_post_reaches_the_handler():
    r = client.post("/api/premortem", json={"plan": "x"}, headers={"origin": "http://localhost:8000"})
    assert r.status_code == 200 and "error" in r.json()


def test_bad_messages_are_rejected():
    assert client.post("/api/ask", json={"messages": "hi"}).status_code == 400


def test_premortem_stream_sends_stages_then_result(monkeypatch):
    import json

    from app import llm

    monkeypatch.setattr(llm, "has_key", lambda: False)  # keyword profile, no network
    monkeypatch.setattr(llm, "embed_query", lambda text: None)
    plan = "Rover with a lithium-ion battery pack and flight connectors mated at the launch site, plus check valves."
    r = client.post("/api/premortem/stream", json={"plan": plan}, headers={"origin": "http://localhost:8000"})
    events = [json.loads(line[5:]) for line in r.text.split("\n") if line.startswith("data:")]
    stages = [e["stage"] for e in events if e["type"] == "stage"]
    assert stages[:2] == ["profile", "matched"] and "risks" in stages
    assert events[-1]["type"] == "result" and events[-1]["result"]["risks"]
    assert "queries" in events[-1]["result"]


def test_premortem_stream_reports_short_plan_as_result_error():
    import json

    r = client.post("/api/premortem/stream", json={"plan": "x"}, headers={"origin": "http://localhost:8000"})
    last = json.loads([line for line in r.text.split("\n") if line.startswith("data:")][-1][5:])
    assert last["type"] == "result" and "error" in last["result"]


def test_oversized_json_body_is_refused():
    r = client.post("/api/premortem", content=b"{" + b" " * 1_100_000 + b"}",
                    headers={"origin": "http://localhost:8000", "content-type": "application/json"})
    assert r.status_code == 413


def test_stream_refuses_when_all_slots_are_busy():
    from app import server

    taken = [server._STREAM_SLOTS.acquire(blocking=False) for _ in range(3)]
    try:
        r = client.post("/api/premortem/stream", json={"plan": "x" * 50}, headers={"origin": "http://localhost:8000"})
        assert r.status_code == 429
    finally:
        for ok in taken:
            if ok:
                server._STREAM_SLOTS.release()


def test_internal_errors_are_not_echoed():
    from app.server import _public_error

    assert _public_error(ValueError("as_of must be YYYY-MM-DD")) == "as_of must be YYYY-MM-DD"
    assert "secret/path" not in _public_error(RuntimeError("relate: secret/path/lessons.rl failed"))
