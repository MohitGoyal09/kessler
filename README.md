<p align="center">
  <a href="https://kessler.mohitx.in">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo/kit/horizontal/kessler-horizontal-white.svg">
      <img alt="Kessler" src="docs/brand/logo/kit/horizontal/kessler-horizontal-black.svg" width="380">
    </picture>
  </a>
</p>

<p align="center"><b>A pre-mortem for mission plans.</b><br>Check your plan against 2,117 NASA lessons learned, in one Relate graph file, before the failure repeats.</p>

<p align="center">
  <a href="https://relatedb.ai"><img alt="Relate: single file" src="https://img.shields.io/badge/Relate-single%20file-4cc9e4?style=flat-square"></a>
  <a href="https://relate.devpost.com"><img alt="Relate by Neo4j Hackathon" src="https://img.shields.io/badge/Relate%20by%20Neo4j-Hackathon%202026-018bff?style=flat-square"></a>
  <img alt="Python 3.12+" src="https://img.shields.io/badge/Python-3.12%2B-3776ab?style=flat-square&logo=python&logoColor=white">
  <img alt="React + TypeScript" src="https://img.shields.io/badge/React-TypeScript-3178c6?style=flat-square&logo=react&logoColor=white">
  <img alt="MCP server" src="https://img.shields.io/badge/MCP-server-111111?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-22c55e?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://kessler.mohitx.in"><b>Website</b></a> ·
  <a href="#setup-and-run"><b>Run it locally</b></a> ·
  <a href="#how-it-uses-relate"><b>How it uses Relate</b></a> ·
  <a href="#where-the-data-lives"><b>The graph file</b></a> ·
  <a href="#eval-would-kessler-have-warned-them"><b>Eval</b></a>
</p>

<p align="center">
  <img alt="The knowledge graph around one component: every NASA lesson that involves a connector, linked to its failure modes, centres and missions" src="docs/screenshots/4-graph.png" width="100%">
</p>

**Stop the cascade: run your pre-mortem against fifty years of NASA mistakes.** Paste a mission plan, design review or test procedure. Kessler walks a graph of NASA's 2,117 public lessons learned, stored in one embedded [Relate](https://relatedb.ai) file, and tells you what already went wrong with the same hardware, where it was learned, and whether the fix ever held.

*Named after the Kessler syndrome: NASA scientist Donald J. Kessler's 1978 finding that one collision in orbit makes the debris for the next. Unlinked lessons work the same way: a failure learned at one centre and never passed on becomes the next centre's failure.*

![A pre-mortem of a lunar rover plan: six ranked failure modes, flagged as silos and recurrences, with the lessons behind each](docs/screenshots/3-report.png)

## Use case

NASA has written down what went wrong for fifty years: 2,117 lessons in its public Lessons Learned Information System (LLIS), from 15 centres. The lessons are there; the connections are not. In the whole system, only **16** lessons reference another lesson. The same connector failure gets written up at Kennedy, then at Goddard, then at JPL, by people who never saw each other's report.

The people the system is for say the same. After the Mars Climate Orbiter and Mars Polar Lander losses, the GAO surveyed NASA's program and project managers: 58% said the systems do not let them retrieve the right lessons at the right time ([GAO-02-195](https://www.gao.gov/products/gao-02-195)). A decade later NASA's Inspector General found that project managers "do not routinely use LLIS", and 12 of 28 surveyed did not use it at all, calling it not user friendly and not relevant to their projects ([IG-12-012](https://oig.nasa.gov/docs/IG-12-012.pdf)).

Kessler is for the engineer preparing a design review, a test, or a launch-site operation, and for the safety reviewer who signs it off. It answers three questions that a document search cannot:

- **What will go wrong with this plan?** The pre-mortem reads the plan, finds every lesson that shares its hardware, subsystem, phase or programme, and rolls them up into the failure modes the plan is most exposed to. Each one shows the lessons behind it, *why* each applies (the shared component, subsystem or phase), and a checklist from their recommendations.
- **Was this learned in a silo?** The same component failing the same way, written up at 3+ centres, with no lesson referencing another. The graph holds **637** such silos.
- **Did the fix hold?** LLIS records whether there is evidence a lesson's fix worked. Kessler finds lessons with none, followed years later by a mishap with the same component and failure mode.

And one time-travel trick: an **as of** date makes the pre-mortem use only lessons written before that date. Run the Mars Climate Orbiter navigation plan as of December 1998 and see what the record already said.

## How it uses Relate

- **Mode: single file (embedded).** The whole graph is one store, [`data/lessons.rl`](data/lessons.rl) (~76 MB), committed to this repo and opened read-only by the app.
- **Why this mode:** lessons learned are reference data that engineers need *where they work*: often on internal or air-gapped networks, and next to plans that are export-controlled or proprietary. One file means no server to run, nothing to configure, and a plan that never leaves the machine (with no Gemini key set, nothing does). A team can drop its own internal lessons into the same file. A directory store adds nothing for read-only data, and an in-memory store would rebuild the graph on every start.
- **What the graph models:**

```
(:Lesson {number, title, center, date, year, event_type, consequence, risk, check,
          recurrence_control, repeat_of_earlier, emb: 768-d vector})
(:Lesson)-[:FROM]->(:Center)            (:Lesson)-[:INVOLVES]->(:Component)       4,969
(:Lesson)-[:FAILED_BY]->(:FailureMode)  (:Lesson)-[:AFFECTS]->(:Subsystem)
(:Lesson)-[:DURING]->(:Phase)           (:Lesson)-[:CAUSED_BY]->(:Cause)
(:Lesson)-[:ABOUT]->(:Mission)          (:Lesson)-[:REFERENCES]->(:Lesson)          16
(:Component)-[:KIND_OF]->(:Component)   e.g. 'check valve' KIND_OF 'valve'           1,015
(:Component)-[:PART_OF]->(:Subsystem)
```

2,117 lessons (1972–2025) · 15 centres · 2,485 components · 26 failure modes · 22 subsystems · 414 missions · 28,229 relationships.

Gemini read each lesson once and tagged it from **fixed vocabularies** (subsystem, failure mode, cause, phase, consequence). Fixed lists are what make the graph work: a 1992 Kennedy lesson and a 2014 JPL lesson only meet if they point at the same `FailureMode` node. Free-text components are normalised (plurals, aliases) and linked into a `KIND_OF` hierarchy, so a plan that says "valve" reaches lessons about check valves and relief valves.

Relate features used:
- **Hybrid retrieval in one store:** a `VECTOR INDEX` on the lesson embeddings and `FULLTEXT INDEX`es, queried with the `SEARCH` clause, then joined with graph matches in the same database.
  ```cypher
  MATCH (l:Lesson) SEARCH l IN (VECTOR INDEX lesson_vec FOR $v LIMIT 300) SCORE AS s
  WHERE ($asof IS NULL OR l.date < $asof) RETURN l.number, s
  ```
- **Multi-hop Cypher for the answers a search cannot give**, e.g. silos:
  ```cypher
  MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)
  MATCH (l)-[:FAILED_BY]->(f:FailureMode)
  WITH c, f, collect(DISTINCT l.center) AS centers, collect(DISTINCT l.number) AS lessons
  WHERE size(centers) >= 3
  OPTIONAL MATCH (a:Lesson)-[x:REFERENCES]->(b:Lesson) WHERE a.number IN lessons AND b.number IN lessons
  WITH c, f, centers, lessons, count(x) AS links WHERE links = 0
  RETURN c.name, f.name, centers, size(lessons)
  ```
- **`shortestPath`** over meaningful edges only, to explain how two missions or lessons are connected.
- **Read-only connections with a statement timeout**, one owner thread per connection (Relate connections are thread-affine). The agent's free-form Cypher tool is checked by Relate's own `classify()` and must be a pure read.
- **Every answer shows its Cypher.** The UI's Cypher tab lists the exact statements and parameters behind each pre-mortem, silo list or agent step, to rerun against the `.rl` file.
- **MCP server** with the same 9 read-only tools, for any MCP client.
- **Streaming:** `/api/premortem/stream` sends one Server-Sent Event per pipeline stage (plan read, graph match, lessons, risks), which the UI draws live.

## Eval: would Kessler have warned them?

We replayed real mishaps. For each of 40 held-out NASA mishaps from 2003 on, Gemini wrote the plan a team might have had *before* the event (drafts that gave the problem away were dropped), and every system could use only lessons dated before the mishap. A further 20 cases were used for tuning and are not counted here. Full method and every judgment: [`eval/RESULTS.md`](eval/RESULTS.md), [`eval/results_test.jsonl`](eval/results_test.jsonl); rerun with `python -m eval.run_eval --split test`.

| System (held-out, n = 40) | Right failure mode in top 3 | in top 5 | An earlier lesson would have warned (top 5) |
|---|---|---|---|
| **Kessler** (graph + vector) | 82% | 90% | 12% |
| Vector search only | 90% | 100% | 18% |
| Gemini alone, no retrieval | 98% | 98% | n/a |
| Base rate (most common modes) | 58% | 72% | n/a |

**What this says, plainly.** On the tuning set Kessler led (80% top-3 against 70% for vector search), but on the held-out set it does not: naming the likely failure mode is something a language model does well from the plan text alone, and plain vector search finds slightly more of the lessons that would have warned. Few systems surface the one lesson that would have prevented a specific mishap (12–18%), which is itself the finding NASA's auditors reported. What the graph adds is what the other systems cannot produce at all: *which centres* already learned it, whether those lessons were ever linked (silos), whether a fix was ever shown to work (Came back), and a cited, inspectable path from the plan to each lesson. We report the held-out numbers as measured and did not tune on them.

## What you can do in the app

| Screen | What it shows | The graph behind it |
|---|---|---|
| **New pre-mortem** | Paste or upload a plan; it runs live, stage by stage: the words it read, the graph nodes they matched, how many lessons match and where they were written, then the ranked risks ([screenshot](docs/screenshots/2-live.png)). | `INVOLVES`, `KIND_OF`, `AFFECTS`, `DURING`, `ABOUT`, plus the vector index |
| **Run report** | Each failure mode with its lessons, the centres that learned it, a Silo / Came back flag, checks for your review and why each lesson applies. Share link, Markdown memo, print. | `FAILED_BY`, `FROM`, `REFERENCES` |
| **Knowledge graph** | The graph around any component or mission, searchable, with a legend that counts and toggles every node and relation type ([screenshot](docs/screenshots/4-graph.png)). | all of the above, drawn with React Flow |
| **Silos** | 637 problems learned at 3+ centres with no lesson citing another; a centre-by-year map of who learned it when ([screenshot](docs/screenshots/5-silos.png)). | `INVOLVES`/`KIND_OF` × `FAILED_BY` × `FROM`, minus `REFERENCES` |
| **Came back** | A lesson with no evidence its fix worked, then a later mishap with the same component and failure: the fix it recommended next to what happened ([screenshot](docs/screenshots/6-came-back.png)). | `recurrence_control`, `INVOLVES`, `FAILED_BY`, `REFERENCES` |
| **Ask** | A Gemini agent with 9 read-only graph tools. Every step shows its Cypher; every answer cites lessons and draws how they connect. Chats are kept in the sidebar. | tools in `app/graph_tools.py` |
| **Lessons** | Search all 2,117 lessons, or browse by failure mode or centre; each lesson shows its graph tags and the lessons elsewhere it should have cited. | full-text index + graph |

Every screen has a **Cypher** button in its header listing the exact read-only queries behind it (press `` ` ``), so a judge can rerun any of them against `data/lessons.rl`.

## Setup and run

Prerequisites: Python 3.12+. A free [Gemini API key](https://aistudio.google.com/apikey) is optional: the silo and recurrence views, the graph API and MCP work without one, and the pre-mortem falls back to matching component names. The key adds plan profiling, vector search and the chat agent (model `gemini-3.8-flash`, set in `.env`).

```bash
git clone <this repo> && cd kessler
python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # optional: put your GEMINI_API_KEY in .env
uvicorn app.server:app --port 8000
```

Open http://localhost:8000. The web UI is prebuilt into `app/static`, so no Node.js is needed. Pick a sample plan on the home screen (or paste your own) and press ⌘↵; then try the Knowledge graph, Silos and Came back views in the sidebar. Press `?` for keyboard shortcuts.

Without the UI:

```bash
curl -X POST localhost:8000/api/premortem -H 'content-type: application/json' \
     -d '{"plan":"Lithium-ion battery modules from a new supplier, flight connectors mated at the launch site, then thermal vacuum testing."}'
curl "localhost:8000/api/silos?component=connector"
```

Or query the store directly:

```python
import relate
db = relate.connect("data/lessons.rl", read_only=True)
db.execute("MATCH (l:Lesson)-[:ABOUT]->(:Mission {name:'Mars Climate Orbiter'}) RETURN l.number, l.title").fetchall()
```

**MCP:** `claude mcp add --transport http kessler http://localhost:8000/mcp/` exposes `premortem`, `find_silos`, `find_recurrences` and six more read-only tools. **Tests:** `pip install -r requirements-dev.txt && pytest -q`.

To change the UI: `cd web && npm install && npm run dev` (proxies the API on port 8766), then `npm run build` to rebuild `app/static`. Stack: React, Tailwind, Radix (shadcn/ui), Motion, React Flow, cmdk.

The server is built to run locally: it answers only for `localhost` and refuses cross-site writes. There is no login or rate limit, so add both before exposing it on a network.

## Where the data lives

- **The Relate store:** [`data/lessons.rl`](data/lessons.rl), one file, about 76 MB, committed. The app opens it read-only; open it yourself with `relate.connect("data/lessons.rl", read_only=True)` or the Relate CLI.
- **What built it:** `data/raw/llis_lessons.json.gz` (the LLIS snapshot), `data/extracted.jsonl` (Gemini's tags per lesson) and `data/embeddings.json.gz` (768-d vectors), all committed, plus `pipeline/build_graph.py`.
- **Runs and chats** you make in the UI stay in your browser's local storage; nothing is written back to the store.

## Rebuild the data

Everything is reproducible from the committed snapshot:

```bash
python -m pipeline.extract       # Gemini tags each lesson -> data/extracted.jsonl (committed)
python -m pipeline.embed         # Gemini embeddings -> data/embeddings.json.gz (committed)
python -m pipeline.build_graph --reset   # -> data/lessons.rl
```

`data/raw/llis_lessons.json.gz` is the LLIS snapshot (December 2026), fetched from the public search endpoint behind llis.nasa.gov.

## Data

- NASA Lessons Learned Information System, llis.nasa.gov, a work of the US Government. Kessler is not affiliated with or endorsed by NASA, and is a research aid for reviews, not a safety certification.
