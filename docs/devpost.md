# Devpost submission: Kessler

**Tagline (≤ 200 chars):** Stop the cascade. Run your mission plan against fifty years of NASA failures: 2,117 lessons learned in one Relate file, linked by component, failure mode, centre and mission.

**Name:** after the Kessler syndrome, NASA scientist Donald J. Kessler's 1978 finding that one collision in orbit makes the debris for the next. Unlinked lessons cascade the same way.

## Inspiration

NASA has written down what went wrong for fifty years: 2,117 public lessons in its Lessons Learned Information System. The lessons exist; the connections do not. Only 16 of them reference another lesson. The same connector failure is written up at Kennedy, then Goddard, then JPL, by people who never saw each other's report. After the Mars Climate Orbiter and Mars Polar Lander losses, 58% of NASA project managers told the GAO they could not get the right lessons at the right time (GAO-02-195); a decade later the Inspector General found most did not use the system at all (IG-12-012).

## What it does

Paste a mission plan, design review or test procedure. Kessler:

- **reads the plan** and finds the components, subsystems, phases and missions it involves;
- **walks the graph** to every lesson that shares them (one `KIND_OF` hop, so "valve" reaches check valves and relief valves), plus vector search on the lesson text;
- **ranks the failure modes** the plan is most exposed to, each with the lessons behind it, why each applies, and checks for the review;
- **flags silos**: the same component failing the same way at 3+ centres with no lesson citing another (637 in the graph);
- **flags fixes that did not hold**: a lesson with no evidence its fix worked, followed years later by the same mishap.

An **as of** date runs the pre-mortem with only the lessons written before that day: run the Mars Climate Orbiter navigation plan as of December 1998 and see what the record already said.

Around it: a live, stage-by-stage run view; a Knowledge graph explorer for any component or mission; Silos and Came back views; a lesson library; and an Ask agent (Gemini, 9 read-only graph tools) whose answers cite lessons and draw how they connect. Every screen has a Cypher button listing the exact queries behind it.

## How we built it

- **Relate, single-file mode.** The whole graph is `data/lessons.rl` (~76 MB), committed, opened read-only. One file because lessons learned are reference data engineers need where they work, often offline or next to export-controlled plans: no server, no config, and with no API key the plan never leaves the machine.
- **The graph:** 2,117 lessons · 15 centres · 2,485 components · 26 failure modes · 22 subsystems · 414 missions · 28,229 relationships. Gemini tagged each lesson once from fixed vocabularies, so a 1992 Kennedy lesson and a 2014 JPL lesson meet at the same `FailureMode` node; components are normalised into a `KIND_OF` hierarchy (1,015 edges).
- **Relate features:** `VECTOR INDEX` + `FULLTEXT INDEX` queried with `SEARCH`, joined with multi-hop `MATCH` in one store; `shortestPath`; read-only connections with a statement timeout; `classify()` to allow only pure reads from the agent's Cypher tool; an MCP server with the same tools.
- **App:** FastAPI (Server-Sent Events for the live run and the agent), React + Tailwind + shadcn/ui + React Flow.

## Eval

We replayed 40 held-out real NASA mishaps (2003+): a pre-event plan for each, and only lessons written before the mishap. Right failure mode in the top 3: Kessler 82%, vector search 90%, Gemini alone 98%, base rate 58%. An earlier lesson that would have warned in the top 5: Kessler 12%, vector 18%. Kessler led on the tuning set but not on the held-out set, and we report that as measured: naming a failure mode is easy for a language model; what the graph adds is which centres already learned it, whether those lessons were ever linked, whether a fix held, and a cited path to each lesson. Method and every judgment are in the repo.

## Challenges

- Making lessons from different decades meet: free-text tags never matched; fixed vocabularies plus a component hierarchy did.
- Honest silos: a silo only counts if lessons from different centres share the component *and* the failure mode *and* no `REFERENCES` edge joins them.
- Keeping the agent safe on an open Cypher tool: Relate's own `classify()` plus a token guard, read-only connections and a row limit.

## What's next

Load a team's internal lessons into the same file; run the pre-mortem inside design-review tools through MCP; a WebAssembly build so the whole thing runs in a browser tab.

## Built with

relate, cypher, python, fastapi, gemini, react, typescript, tailwindcss, react-flow, mcp

## Credits

Data: NASA LLIS (llis.nasa.gov), a US Government work; not affiliated with or endorsed by NASA. Server scaffolding reused from our other entry, GoodLaw, which builds on Precedent Graph (MIT). Code written with Claude Code.
