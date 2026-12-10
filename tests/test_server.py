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
