"""Make sure the Relate store data/lessons.rl exists before serving; rebuild it from data/ if it is missing."""
import os
import sys
from pathlib import Path

import relate

ROOT = Path(__file__).resolve().parent.parent
STORE = Path(os.getenv("RELATE_STORE", ROOT / "data" / "lessons.rl"))


def ensure_graph() -> None:
    if STORE.exists():
        conn = relate.connect(str(STORE), read_only=True)
        try:
            if list(conn.execute("MATCH (m:Meta) RETURN m.lessons AS n")):
                print(f"[bootstrap] {STORE.name} ready", flush=True)
                return
        finally:
            conn.close()
    print(f"[bootstrap] building {STORE} from data/ (about a minute)", flush=True)
    sys.path.insert(0, str(ROOT))
    from pipeline.build_graph import load_inputs, write
    STORE.unlink(missing_ok=True)
    conn = relate.connect(str(STORE))
    try:
        write(conn, *load_inputs())
    finally:
        conn.close()
    print("[bootstrap] store built", flush=True)


if __name__ == "__main__":
    ensure_graph()
