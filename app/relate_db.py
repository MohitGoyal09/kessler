"""Read-only access to the Relate store data/lessons.rl: query lanes, Cypher capture, and a guarded free-form query.

Reused from GoodLaw (our other entry): Relate connections are thread-affine, so each lane is one thread that
owns one read-only connection.
"""
import atexit
import contextvars
import itertools
import textwrap
import os
import queue
import re
import threading
from concurrent.futures import Future
from concurrent.futures import TimeoutError as FutureTimeout
from pathlib import Path

import relate


STORE = Path(os.getenv("RELATE_STORE", Path(__file__).resolve().parent.parent / "data" / "lessons.rl"))
QUERY_TIMEOUT_S = float(os.getenv("QUERY_TIMEOUT_S", "10"))

# Relate connections are thread-affine (threadsafety=1): the thread that opens one must use it and close it.
# Each lane is one worker thread that owns its own read-only connection and runs its queries in order.
# Fixed tool queries use the "tools" lane; free-form run_cypher queries use "adhoc", so a slow or abusive
# ad-hoc query can only delay other ad-hoc queries, never the verdict tools.
# ponytail: one query at a time per lane; add lanes (each opens the store read-only) if throughput matters.
class _Lane:
    def __init__(self, name):
        self.name, self.jobs, self.lock, self.thread = name, queue.Queue(), threading.Lock(), None

    def _serve(self):
        conn = None
        while True:
            job = self.jobs.get()
            if job is None:
                if conn:
                    conn.close()  # on this thread, while the interpreter is still alive
                return
            fut, work = job
            if not fut.set_running_or_notify_cancel():  # the caller gave up waiting: skip the work
                continue
            try:
                if conn is None:  # opened lazily, and retried on the next query if the store is missing
                    conn = relate.connect(str(STORE), read_only=True)
                    conn.statement_timeout = QUERY_TIMEOUT_S
                fut.set_result(work(conn))
            except Exception as e:
                fut.set_exception(e)

    def submit(self, work):
        """Run work(conn) on this lane's thread."""
        with self.lock:
            if self.thread is None:
                self.thread = threading.Thread(target=self._serve, name=f"relate-{self.name}", daemon=True)
                self.thread.start()
        fut = Future()
        self.jobs.put((fut, work))
        return fut

    def stop(self):
        if self.thread and self.thread.is_alive():
            self.jobs.put(None)
            self.thread.join(timeout=QUERY_TIMEOUT_S + 5)


_LANES = {"tools": _Lane("tools"), "adhoc": _Lane("adhoc")}
atexit.register(lambda: [lane.stop() for lane in _LANES.values()])


# Collects the Cypher a tool call runs, so the UI can show "view the query" for every step.
_TRACE = contextvars.ContextVar("cypher_trace", default=None)
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _record(query, params):
    trace = _TRACE.get()
    if trace is None:
        return
    text = textwrap.dedent(query).strip()
    shown = {k: (v if not isinstance(v, (list, tuple)) or len(v) <= 6 else [*v[:6], "..."]) for k, v in params.items()}
    for q in trace:
        if q["query"] == text:
            q["runs"] += 1
            return
    trace.append({"query": text, "params": shown, "runs": 1})


def with_queries(fn, *args, **kwargs):
    """Call a tool and add the distinct Cypher statements it ran as result["queries"]."""
    token = _TRACE.set([])
    try:
        out = fn(*args, **kwargs)
        queries = _TRACE.get()
    finally:
        _TRACE.reset(token)
    return {**out, "queries": queries} if isinstance(out, dict) else out


def ro(query, params=None, limit=None, lane="tools"):
    """Run a read-only query on a lane's owner thread; `limit` stops reading rows after that many."""
    _record(query, params or {})
    def work(conn):
        rows = conn.execute(query, params or {})
        return [dict(r) for r in (itertools.islice(rows, limit) if limit else rows)]
    return _wait(_LANES[lane].submit(work))


def _wait(fut):
    try:
        return fut.result(timeout=QUERY_TIMEOUT_S + 5)  # the engine cancels first; this is a backstop
    except FutureTimeout:
        fut.cancel()
        raise TimeoutError(f"query did not finish within {QUERY_TIMEOUT_S + 5:.0f}s") from None



# One left-to-right pass over strings and comments (two separate passes can be fooled by a quote inside a comment).
TOKEN_RE = re.compile(r"//[^\n]*|/\*.*?\*/|'(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\"|`(?:[^`]|``)*`", re.S)
MAX_ROWS = 50


def guarded_read(query: str) -> list[dict]:
    """Run free-form Cypher only if Relate's own classifier says it is a pure read. Raises ValueError otherwise."""
    kind = _wait(_LANES["adhoc"].submit(lambda conn: conn.classify(query).query_type))
    code = TOKEN_RE.sub(lambda m: {"'": "''", '"': "''", "`": "x"}.get(m.group(0)[0], " "), query)
    # second guard: the engine already refuses file and URL loads by default, but never allow them here
    if kind != "r" or re.search(r"\bLOAD\s+CSV\b|\bUSE\b", code, re.I):
        raise ValueError("Only read-only queries are allowed.")
    if not re.search(r"\bLIMIT\b", code, re.I):
        query = query.rstrip().rstrip(";") + f"\nLIMIT {MAX_ROWS + 1}"  # stop huge results before they are built
    return ro(query, limit=MAX_ROWS + 1, lane="adhoc")
