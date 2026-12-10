"""FastAPI server: streaming agent, direct graph endpoints, MCP at /mcp, and the static UI."""
import contextlib
import json
import logging
import queue
import threading
import time
import os
from pathlib import Path

# load .env (no extra dependency)
_env = Path(__file__).resolve().parent.parent / ".env"
if _env.exists():
    for _line in _env.read_text().splitlines():
        if "=" in _line and not _line.lstrip().startswith("#"):
            _k, _v = _line.split("=", 1)
            os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

from fastapi import HTTPException, FastAPI, Form, Request, UploadFile  # noqa: E402
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse  # noqa: E402
from fastapi.staticfiles import StaticFiles  # noqa: E402
from starlette.middleware.trustedhost import TrustedHostMiddleware  # noqa: E402
from starlette.concurrency import run_in_threadpool  # noqa: E402

from . import graph_tools as gt  # noqa: E402
from . import llm  # noqa: E402
from .agent import run  # noqa: E402
from .documents import extract_text  # noqa: E402
from .mcp_server import mcp  # noqa: E402
from .premortem import MAX_PLAN_CHARS, premortem  # noqa: E402
from .relate_db import STORE, with_queries  # noqa: E402


@contextlib.asynccontextmanager
async def lifespan(_app):
    if os.getenv("SKIP_BOOTSTRAP") != "1":
        from .bootstrap import ensure_graph
        ensure_graph()
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="Hindsight", lifespan=lifespan)
# Local-first server: only answer for localhost (or hosts listed in ALLOWED_HOSTS), which blocks DNS rebinding, and
# refuse cross-site POSTs, so another web page open in the same browser cannot drive the agent or spend the API key.
ALLOWED_HOSTS = ["localhost", "127.0.0.1"] + [h.strip() for h in os.getenv("ALLOWED_HOSTS", "").split(",") if h.strip()]
app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)


@app.middleware("http")
async def same_origin_writes(req: Request, call_next):
    """Browsers send Origin on cross-site writes: it must equal this server's own scheme://host:port."""
    origin = req.headers.get("origin")
    if req.method not in ("GET", "HEAD", "OPTIONS") and origin and origin != str(req.base_url).rstrip("/"):
        return JSONResponse({"error": "cross-origin request refused"}, status_code=403)
    return await call_next(req)

app.mount("/mcp", mcp.streamable_http_app())
STATIC = Path(__file__).parent / "static"
STATIC.mkdir(exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC), name="static")


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html", headers={"Cache-Control": "no-cache, must-revalidate"})


@app.get("/api/health")
def health():
    try:
        return {"ok": True, "stats": gt.stats(), "model": llm.MODEL, "agent": llm.has_key(), "store": STORE.name}
    except Exception as e:
        return JSONResponse({"ok": False, "error": _public_error(e)}, status_code=503)


MAX_MESSAGE_CHARS = 20_000
MAX_UPLOAD_BYTES = 5_000_000
MAX_JSON_BYTES = 1_000_000
log = logging.getLogger("hindsight")


def _public_error(e: Exception) -> str:
    """What a client may see: our own input errors verbatim, anything else only as a generic line (full trace in the log)."""
    if isinstance(e, (ValueError, TimeoutError)):
        return str(e)[:300]
    log.exception("request failed")
    return "Internal error while querying the graph (details in the server log)."


async def _json(req):
    """Request body as a dict; anything else (array, string, bad JSON) becomes an empty dict. Bodies over 1 MB are refused."""
    if int(req.headers.get("content-length") or 0) > MAX_JSON_BYTES:
        raise HTTPException(status_code=413, detail="Request body too large")
    try:
        body = await req.json()
    except ValueError:
        return {}
    return body if isinstance(body, dict) else {}


def _clean_messages(raw):
    """Keep the last 12 user/assistant turns with string content, each capped in length."""
    if not isinstance(raw, list):
        return []
    out = [{"role": m["role"], "content": m["content"][:MAX_MESSAGE_CHARS]} for m in raw[-12:]
           if isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str)]
    return out if out and out[-1]["role"] == "user" else []


@app.post("/api/ask")
async def ask(req: Request):
    messages = _clean_messages((await _json(req)).get("messages"))
    if not messages:
        return JSONResponse({"error": "messages must be a list of {role, content} with text content"}, status_code=400)

    def stream():
        for ev in run(messages):
            yield f"data: {json.dumps(ev, default=str)}\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


def _wrap(fn, **kw):
    try:
        return JSONResponse(json.loads(json.dumps(with_queries(fn, **kw), default=str)))
    except Exception as e:
        return JSONResponse({"error": _public_error(e)}, status_code=400)


@app.post("/api/premortem")
async def premortem_api(req: Request):
    body = await _json(req)
    return await run_in_threadpool(_wrap, premortem, plan=str(body.get("plan", "")),
                                   as_of=str(body.get("as_of") or "") or None)


_STREAM_SLOTS = threading.BoundedSemaphore(3)  # at most 3 streamed pre-mortems at once; more get a 429
_STREAM_DEADLINE_S = 180


class _Cancelled(Exception):
    pass


@app.post("/api/premortem/stream")
async def premortem_stream(req: Request):
    """Same pre-mortem, streamed: one event per finished stage, then the full result (Server-Sent Events).
    A closed connection or the deadline cancels the run at its next stage instead of letting it finish unseen."""
    body = await _json(req)
    plan, as_of = str(body.get("plan", "")), str(body.get("as_of") or "") or None
    if not _STREAM_SLOTS.acquire(blocking=False):
        return JSONResponse({"error": "Too many pre-mortems running; try again in a moment."}, status_code=429)
    events: queue.Queue = queue.Queue()
    cancel = threading.Event()
    deadline = time.monotonic() + _STREAM_DEADLINE_S

    def progress(stage, data):
        if cancel.is_set() or time.monotonic() > deadline:
            raise _Cancelled()
        events.put({"type": "stage", "stage": stage, **data})

    def work():
        try:
            res = with_queries(premortem, plan=plan, as_of=as_of, progress=progress)
            events.put({"type": "result", "result": res})
        except _Cancelled:
            events.put({"type": "error", "message": "Cancelled or timed out."})
        except Exception as e:  # surfaced to the client as an error event, never a hung stream
            events.put({"type": "error", "message": _public_error(e)})
        finally:
            _STREAM_SLOTS.release()
            events.put(None)

    threading.Thread(target=work, daemon=True).start()

    def stream():
        try:
            while True:
                try:
                    ev = events.get(timeout=10)
                except queue.Empty:
                    yield ": keep-alive\n\n"  # a write to a closed socket ends this generator, which cancels the run
                    continue
                if ev is None:
                    return
                yield f"data: {json.dumps(ev, default=str)}\n\n"
        finally:
            cancel.set()

    return StreamingResponse(stream(), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/api/premortem/upload")
async def premortem_upload(file: UploadFile, as_of: str | None = Form(None)):
    """Pre-mortem for a plan uploaded as .docx, .pdf, .txt or .md."""
    data = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        return JSONResponse({"error": "File is larger than 5 MB."}, status_code=413)
    try:
        text = await run_in_threadpool(extract_text, file.filename or "", data)
    except ValueError as e:
        return JSONResponse({"error": str(e)}, status_code=400)
    resp = await run_in_threadpool(_wrap, premortem, plan=text, as_of=as_of or None)
    body = json.loads(resp.body)
    if "error" not in body:
        body["text"], body["filename"] = text[:MAX_PLAN_CHARS], file.filename
    return JSONResponse(body, status_code=resp.status_code)


@app.get("/api/search")
def search(q: str, limit: int = 10, center: str | None = None, as_of: str | None = None):
    return _wrap(gt.search_lessons, query=q, limit=limit, center=center or None, as_of=as_of or None)


@app.get("/api/lesson")
def lesson(n: str):
    return _wrap(gt.get_lesson, lesson=n)


@app.get("/api/silos")
def silos(component: str | None = None, subsystem: str | None = None, min_centers: int = 3, limit: int = 12):
    return _wrap(gt.find_silos, component=component or None, subsystem=subsystem or None,
                 min_centers=min_centers, limit=limit)


@app.get("/api/recurrences")
def recurrences(component: str | None = None, failure_mode: str | None = None, limit: int = 12):
    return _wrap(gt.find_recurrences, component=component or None, failure_mode=failure_mode or None, limit=limit)


@app.get("/api/component")
def component(name: str):
    return _wrap(gt.component_profile, component=name)


@app.get("/api/mission")
def mission(name: str):
    return _wrap(gt.mission_profile, mission=name)


@app.get("/api/graph/suggest")
def graph_suggest(q: str = "", limit: int = 6):
    return _wrap(gt.suggest, q=q, limit=limit)


@app.get("/api/graph")
def graph(component: str | None = None, mission: str | None = None, limit: int = 24):
    return _wrap(gt.neighbourhood, component=component or None, mission=mission or None, limit=limit)


@app.get("/api/path")
def path(a: str, b: str):
    return _wrap(gt.connection_path, a=a, b=b)


@app.get("/api/stats")
def stats():
    return _wrap(gt.stats)
