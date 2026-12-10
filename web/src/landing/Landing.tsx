import { ArrowRight, ArrowUpRight, Copy, Unlink } from "lucide-react";
import { MotionConfig, motion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Chip } from "@/components/shell";
import type { Graph, StageEvent } from "@/lib/api";
import { cn, yearSpan } from "@/lib/utils";
import { RunLive } from "@/pages/RunLive";
import { SiloMap } from "@/pages/Silos";
import { AskStage } from "./AskStage";
import { Cascade } from "./Cascade";
import { Footer } from "./Footer";
import { Nav } from "./Nav";
import { Reveal } from "./Reveal";
import { GraphBento } from "./GraphBento";
import data from "./data.json";
import { LinkGrid } from "./LinkGrid";

type LessonRow = [string, number, string, 0 | 1];
const LESSONS = data.lessons as LessonRow[];
const REFS = data.refs as [string, string][];
const SILO = data.silo;
const RUN = data.run as { plan: string; events: StageEvent[] };
const REPO = "https://github.com/MohitGoyal09/kessler";

/** Replays a real recorded stream of the lunar-rover pre-mortem, stage by stage, on a loop. */
function RunReplay() {
  const [n, setN] = useState(0);
  const [cycle, setCycle] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduce) return setN(RUN.events.length);
    let timers: number[] = [];
    const io = new IntersectionObserver(([e]) => {
      timers.forEach(clearTimeout);
      timers = [];
      if (!e.isIntersecting) return;
      setN(0);
      const at = [700, 1900, 2900, 4100, 5600];
      at.forEach((ms, i) =>
        timers.push(window.setTimeout(() => setN(i + 1), ms)),
      );
      timers.push(window.setTimeout(() => setCycle((c) => c + 1), 12500));
    });
    if (box.current) io.observe(box.current);
    return () => (timers.forEach(clearTimeout), io.disconnect());
  }, [cycle]);
  return (
    <div ref={box} data-theme="dark" className="text-foreground">
      <RunLive
        bare
        key={cycle}
        plan={RUN.plan}
        asOf={null}
        events={RUN.events.slice(0, n)}
        done={n >= RUN.events.length}
      />
    </div>
  );
}

function CopyLine({ text }: { text: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => (setOk(true), setTimeout(() => setOk(false), 1400)),
          () => {},
        )
      }
      className="press group flex w-full items-center gap-3 rounded-xl border border-black/15 bg-white px-4 py-3 text-left font-mono text-[13px] text-black hover:border-black/40"
    >
      <span className="text-black/40">$</span>
      <span className="min-w-0 flex-1 truncate">{text}</span>
      <span className="flex items-center gap-1.5 font-sans text-[12px] text-black/50 group-hover:text-black">
        <Copy className="size-3.5" /> {ok ? "Copied" : "Copy"}
      </span>
    </button>
  );
}

const EVAL = [
  { name: "Gemini alone (no retrieval)", top3: 98, warned: null },
  { name: "Vector search only", top3: 90, warned: 18 },
  { name: "Kessler (graph + vector)", top3: 82, warned: 12, ours: true },
  { name: "Base rate", top3: 58, warned: null },
];

/** The hook: the cascade falls behind at half speed while the headline lifts away (parallax on window scroll). */
function Hero() {
  const { scrollY } = useScroll();
  const fieldY = useTransform(scrollY, [0, 900], [0, 260]);
  const fieldScale = useTransform(scrollY, [0, 900], [1, 1.12]);
  const textY = useTransform(scrollY, [0, 700], [0, -90]);
  const textO = useTransform(scrollY, [0, 520], [1, 0]);
  return (
    <section
      aria-labelledby="hero-h"
      className="relative min-h-[100svh] overflow-hidden"
    >
      <motion.div
        className="absolute inset-0"
        style={{ y: fieldY, scale: fieldScale }}
      >
        <Cascade lessons={LESSONS} className="h-full w-full" />
      </motion.div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[#050608]"
      />
      <motion.div
        style={{ y: textY, opacity: textO }}
        className="relative mx-auto flex min-h-[100svh] max-w-[1320px] flex-col justify-end px-5 pt-28 pb-20 sm:px-8 sm:pb-28"
      >
        <h1
          id="hero-h"
          className="hero-in max-w-[14ch] text-[clamp(3rem,1.6rem+6vw,7rem)] leading-[0.95] font-semibold tracking-[-0.045em]"
        >
          NASA learned it.{" "}
          <span className="text-white/45">Then learned it again.</span>
        </h1>
        <p className="hero-in mt-7 max-w-[46ch] text-[clamp(1.05rem,0.95rem+0.4vw,1.25rem)] leading-[1.55] text-white/70 [animation-delay:120ms]">
          Check your mission plan against fifty years of NASA lessons learned,
          before the same failure happens twice.
        </p>
        <div className="hero-in mt-9 flex flex-wrap gap-3 [animation-delay:220ms]">
          <a
            href="#run"
            className="press inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-black hover:bg-white/90"
          >
            Run it locally <ArrowRight className="size-4" />
          </a>
          <a
            href={REPO}
            className="press inline-flex h-12 items-center gap-2 rounded-full border border-white/20 px-6 text-[15px] font-medium text-white hover:border-white/50"
          >
            View on GitHub <ArrowUpRight className="size-4" />
          </a>
        </div>
      </motion.div>
    </section>
  );
}

const STEPS = [
  [
    "Read",
    "Gemini reads the plan and names its components, subsystems, phases and missions.",
  ],
  [
    "Match",
    'Relate finds them as graph nodes, one KIND_OF hop wide, so "valve" also reaches check valves.',
  ],
  [
    "Search",
    "Graph paths and a vector index pull every lesson that shares them, across all fifteen centres.",
  ],
  [
    "Rank",
    "Lessons roll up into failure modes, flagged when they are silos or when a fix never held.",
  ],
] as const;

export function Landing() {
  const graph = data.graph as Graph;
  return (
    <MotionConfig reducedMotion="user">
      <main className="min-h-dvh overflow-x-clip bg-[#050608] text-white">
        <Nav repo={REPO} />
        <Hero />

        {/* 2 · Tension: 16 of 2,117 */}
        <section
          aria-labelledby="gap-h"
          className="bg-[#4cc9e4] text-[#04161b]"
        >
          <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
              <div>
                <Reveal>
                  <h2
                    id="gap-h"
                    className="text-[clamp(2.6rem,1.4rem+5vw,6rem)] leading-[0.95] font-semibold tracking-[-0.045em]"
                  >
                    16 <span className="opacity-55">of 2,117</span>
                  </h2>
                </Reveal>
                <p className="mt-5 max-w-[34ch] text-[20px] leading-[1.45] font-medium">
                  lessons cite another lesson. The rest were written alone, at
                  one centre, for one project.
                </p>
              </div>
              <div className="grid gap-4 text-[15px] leading-[1.55] sm:grid-cols-2">
                <blockquote className="border-t-2 border-[#04161b] pt-4">
                  58% of NASA program and project managers said the lessons
                  systems did not give them the right lessons at the right time.
                  <footer className="mt-2 text-[13px] font-medium opacity-70">
                    GAO-02-195, after the Mars Climate Orbiter and Mars Polar
                    Lander losses
                  </footer>
                </blockquote>
                <blockquote className="border-t-2 border-[#04161b] pt-4">
                  Project managers do not routinely use the Lessons Learned
                  Information System; 12 of 28 surveyed did not use it at all.
                  <footer className="mt-2 text-[13px] font-medium opacity-70">
                    NASA OIG, IG-12-012
                  </footer>
                </blockquote>
              </div>
            </div>
            <div className="mt-16">
              <LinkGrid lessons={LESSONS} refs={REFS} />
            </div>
          </div>
        </section>

        {/* 3 · Show: the live run */}
        <section id="how" aria-labelledby="run-h" className="bg-[#050608]">
          <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-center">
            <div>
              <Reveal>
                <h2
                  id="run-h"
                  className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]"
                >
                  Paste a plan.{" "}
                  <span className="text-white/45">Watch the graph answer.</span>
                </h2>
              </Reveal>
              <ol className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2">
                {STEPS.map(([t, d], i) => (
                  <Reveal key={t} delay={i * 0.08} y={18}>
                    <li className="list-none">
                      <div className="flex items-center gap-3">
                        <span className="grid size-7 place-items-center rounded-full border border-white/20 text-[12px] font-medium tabular-nums">
                          {i + 1}
                        </span>
                        <span className="text-[17px] font-semibold tracking-[-0.01em]">
                          {t}
                        </span>
                      </div>
                      <p className="mt-2 text-[15px] leading-[1.55] text-white/60">
                        {d}
                      </p>
                    </li>
                  </Reveal>
                ))}
              </ol>
            </div>
            <RunReplay />
          </div>
        </section>

        {/* 4 · Show: silos */}
        <section
          id="silos"
          aria-labelledby="silo-h"
          data-theme="light"
          className="overflow-x-clip bg-[#f4f3ef] text-[#0a0a0a]"
        >
          <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <Reveal>
                <h2
                  id="silo-h"
                  className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]"
                >
                  Learned at {SILO.n_centers} centres.{" "}
                  <span className="text-black/40">Never linked.</span>
                </h2>
              </Reveal>
              <div className="flex flex-wrap items-center gap-2 text-[14px] text-black/60">
                <Chip tone="silo" icon={Unlink}>
                  Silo
                </Chip>
                <span>
                  “{SILO.component}” · {SILO.failure_mode} · {SILO.n_lessons}{" "}
                  lessons, {yearSpan(SILO.first, SILO.last)}
                </span>
              </div>
            </div>
            <p className="mt-5 max-w-[62ch] text-[17px] leading-[1.55] text-black/65">
              The same component failing the same way at three or more NASA
              centres, with no lesson citing another. The graph holds 637 of
              them. Hover a dot to read the lesson.
            </p>
            <div className="mt-10 overflow-x-auto rounded-[20px] bg-white p-2 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.35)]">
              <SiloMap lessons={SILO.lessons} lessonHref={(n) => `https://llis.nasa.gov/lesson/${n}`} />
            </div>
          </div>
        </section>

        {/* 5 · Show: the agent, staged */}
        <section
          id="ask"
          aria-labelledby="ask-h"
          className="overflow-x-clip bg-[#050608]"
        >
          <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-center [&>*]:min-w-0">
            <div>
              <Reveal>
                <h2
                  id="ask-h"
                  className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]"
                >
                  Ask the record.{" "}
                  <span className="text-white/45">Every answer cites it.</span>
                </h2>
              </Reveal>
              <p className="mt-6 max-w-[44ch] text-[16px] leading-[1.6] text-white/65">
                A Gemini agent with nine read-only graph tools: silos,
                recurrences, component and mission profiles, paths between
                lessons, and checked Cypher. It answers only from the graph,
                names every lesson it used, and draws how they connect.
              </p>
              <a
                href={`${REPO}/blob/main/app/agent.py`}
                className="mt-7 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#4cc9e4] hover:underline"
              >
                See the agent's tools <ArrowUpRight className="size-4" />
              </a>
            </div>
            <div className="-mr-5 sm:-mr-8 lg:mr-0">
              <AskStage />
            </div>
          </div>
        </section>

        {/* 6 · What the graph gives you: the bento */}
        <section
          id="graph"
          aria-labelledby="bento-h"
          className="overflow-x-clip bg-[#050608]"
        >
          <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
            <Reveal>
              <h2
                id="bento-h"
                className="max-w-[20ch] text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]"
              >
                What a search can't see.{" "}
                <span className="text-white/45">What a graph can.</span>
              </h2>
            </Reveal>
            <div className="mt-12">
              <GraphBento lessons={LESSONS} graph={graph} repo="#run" />
            </div>
          </div>
        </section>

        {/* 7 · Reassure: one file */}
        <section
          aria-labelledby="file-h"
          data-theme="light"
          className="bg-[#f4f3ef] text-[#0a0a0a]"
        >
          <div className="mx-auto max-w-[1320px] px-5 py-24 sm:px-8 sm:py-32">
            <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div>
                <Reveal>
                  <h2
                    id="file-h"
                    className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]"
                  >
                    One file. <span className="text-black/40">No server.</span>
                  </h2>
                </Reveal>
                <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.55] text-black/65">
                  The whole graph is{" "}
                  <span className="font-mono text-[15px] text-black">
                    data/lessons.rl
                  </span>
                  , an embedded Relate store committed to the repo and opened
                  read-only. It runs offline next to export-controlled plans;
                  with no API key, nothing leaves the machine. Every screen
                  shows the exact Cypher it ran.
                </p>
              </div>
              <div className="grid min-w-0 grid-cols-2 border-t border-l border-black/15 sm:grid-cols-3 [&>*]:min-w-0">
                {[
                  ["2,117", "lessons, 1972–2025"],
                  ["15", "NASA centres"],
                  ["2,485", "components, KIND_OF linked"],
                  ["26", "failure modes"],
                  ["414", "missions"],
                  ["28,229", "relationships"],
                ].map(([v, l]) => (
                  <div
                    key={l}
                    className="border-r border-b border-black/15 p-5 sm:p-6"
                  >
                    <div className="text-[clamp(1.8rem,1.2rem+1.6vw,2.6rem)] font-semibold tracking-[-0.03em] tabular-nums">
                      {v}
                    </div>
                    <div className="mt-1 text-[13.5px] text-black/55">{l}</div>
                  </div>
                ))}
                <pre className="col-span-2 overflow-x-auto border-r border-b border-black/15 bg-white p-5 font-mono text-[12.5px] leading-[1.6] text-black/80 sm:col-span-3 sm:p-6">{`MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)
MATCH (l)-[:FAILED_BY]->(f:FailureMode)
WITH c, f, collect(DISTINCT l.center) AS centers, collect(l.number) AS ns
WHERE size(centers) >= 3
OPTIONAL MATCH (a:Lesson)-[x:REFERENCES]->(b:Lesson)
  WHERE a.number IN ns AND b.number IN ns
WITH c, f, centers, count(x) AS links WHERE links = 0
RETURN c.name, f.name, centers          // 637 silos`}</pre>
              </div>
            </div>
          </div>
        </section>

        {/* 6 · Prove: the honest eval */}
        <section id="eval" aria-labelledby="eval-h" className="bg-[#050608]">
          <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div>
              <Reveal>
                <h2
                  id="eval-h"
                  className="text-[clamp(2rem,1.3rem+2.6vw,3.4rem)] leading-[1.02] font-semibold tracking-[-0.04em]"
                >
                  Would it have warned them?
                </h2>
              </Reveal>
              <p className="mt-6 text-[16px] leading-[1.6] text-white/65">
                40 held-out real mishaps since 2003. Each system saw a plan
                written as if before the event, and only lessons dated before
                it. A language model names the failure mode best from the text
                alone; what the graph adds is who already learned it, whether
                anyone linked it, and whether the fix held. We report the
                numbers as measured.
              </p>
              <a
                href={`${REPO}/blob/main/eval/RESULTS.md`}
                className="mt-6 inline-flex items-center gap-1 text-[14px] font-medium text-[#4cc9e4] hover:underline"
              >
                Method and every judgment <ArrowUpRight className="size-3.5" />
              </a>
            </div>
            <div className="space-y-5 self-end">
              <div className="grid grid-cols-[1fr_auto] text-[12px] text-white/45">
                <span>Right failure mode in the top 3</span>
                <span>Earlier lesson would have warned</span>
              </div>
              {EVAL.map((e) => (
                <div key={e.name}>
                  <div className="flex items-baseline justify-between gap-4 text-[15px]">
                    <span
                      className={cn(
                        e.ours ? "font-semibold text-white" : "text-white/70",
                      )}
                    >
                      {e.name}
                    </span>
                    <span className="font-mono text-[13px] text-white/55 tabular-nums">
                      {e.warned === null ? "n/a" : `${e.warned}%`}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={cn(
                          "bar-in h-full rounded-full",
                          e.ours ? "bg-[#4cc9e4]" : "bg-white/45",
                        )}
                        style={{ width: `${e.top3}%` }}
                      />
                    </div>
                    <span className="w-12 text-right font-mono text-[14px] tabular-nums">
                      {e.top3}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Run it locally: the conversion, since the product runs next to your plans, not on our server */}
        <section id="run" aria-labelledby="runlocal-h" className="bg-[#050608]">
          <div className="mx-auto grid max-w-[1320px] gap-12 px-5 py-24 sm:px-8 sm:py-32 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] [&>*]:min-w-0">
            <Reveal>
              <h2 id="runlocal-h" className="text-[clamp(2.2rem,1.4rem+3vw,4rem)] leading-[1] font-semibold tracking-[-0.04em]">
                Run it in two minutes. <span className="text-white/45">On your machine.</span>
              </h2>
              <p className="mt-6 max-w-[44ch] text-[16px] leading-[1.6] text-white/65">
                Kessler runs next to your plans, not on our server. The graph ships in the repo; a free Gemini key adds plan reading, vector search and the agent, and everything else works without one.
              </p>
              <a href={REPO} className="press mt-8 inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-black hover:bg-white/90">
                View on GitHub <ArrowUpRight className="size-4" />
              </a>
            </Reveal>
            <div className="space-y-4">
              {[
                ["Clone", `git clone ${REPO} && cd kessler`],
                ["Install", "python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt"],
                ["Run", "uvicorn app.server:app   # then open http://localhost:8000"],
                ["Optional: connect any MCP client", "claude mcp add --transport http kessler http://localhost:8000/mcp/"],
              ].map(([t, cmd], i) => (
                <Reveal key={t} delay={i * 0.08} y={16}>
                  <div className="flex items-center gap-3 text-[15px] font-medium">
                    <span className="grid size-7 place-items-center rounded-full border border-white/20 text-[12px] tabular-nums">{i + 1}</span>
                    {t}
                  </div>
                  <div className="mt-2.5" data-theme="dark">
                    <CopyLine text={cmd} />
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <Footer repo={REPO} />
      </main>
    </MotionConfig>
  );
}
