import { ArrowRight, ArrowUpRight, Check, Copy, History, Unlink } from "lucide-react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { AnimatePresence, MotionConfig, motion, useScroll, useTransform } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Chip } from "@/components/shell";
import type { Graph, StageEvent } from "@/lib/api";
import { CENTER_NAMES, yearSpan } from "@/lib/utils";
import { SiloMap } from "@/pages/Silos";
import { AskStage } from "./AskStage";
import { EvalSection } from "./EvalSection";
import { FilmSection } from "./FilmSection";
import { HowItWorks } from "./HowItWorks";
import { Cascade } from "./Cascade";
import { Footer } from "./Footer";
import { GitHubIcon, Nav } from "./Nav";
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
type Again = { earlier: string; earlier_center: string; earlier_year: number; later: string; later_center: string; later_year: number; later_consequence: string; component: string };
// Real recurrences from the store: an earlier lesson with no evidence its fix worked, then the same mishap later.
const AGAIN = (data as unknown as { again: Again[] }).again;
const AGAIN_TARGETS = AGAIN.map((a) => a.later);
const CONSEQUENCE: Record<string, string> = { "Injury or fatality": "Injury", "Loss of mission or vehicle": "Mission lost" };
const RISKS = (RUN.events.find((e) => (e as { stage?: string }).stage === "risks") as unknown as { risks: Parameters<typeof EvalSection>[0]["risks"] }).risks;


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


/** The hook: the cascade falls behind at half speed while the headline lifts away (parallax on window scroll). */
function Hero() {
  const { scrollY } = useScroll();
  const fieldY = useTransform(scrollY, [0, 900], [0, 260]);
  const fieldScale = useTransform(scrollY, [0, 900], [1, 1.12]);
  const textY = useTransform(scrollY, [0, 700], [0, -90]);
  const textO = useTransform(scrollY, [0, 520], [1, 0]);
  const [hit, setHit] = useState<{ a: Again; x: number; y: number; key: number } | null>(null);
  const onStrike = useCallback((e: { n: string; x: number; y: number }) => {
    const a = AGAIN.find((p) => p.later === e.n);
    if (a) setHit({ a, x: e.x, y: e.y, key: performance.now() });
  }, []);
  useEffect(() => {
    if (!hit) return;
    const id = window.setTimeout(() => setHit(null), 3400);
    return () => window.clearTimeout(id);
  }, [hit]);
  return (
    <section
      aria-labelledby="hero-h"
      className="relative min-h-[100svh] overflow-hidden"
    >
      <motion.div
        className="absolute inset-0"
        style={{ y: fieldY, scale: fieldScale }}
      >
        <Cascade lessons={LESSONS} targets={AGAIN_TARGETS} onStrike={onStrike} className="h-full w-full" />
        <AnimatePresence>
          {hit && (
            <motion.div
              key={hit.key}
              initial={{ opacity: 0, y: 6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
              transition={{ type: "spring", stiffness: 380, damping: 28, delay: 0.15 }}
              className="pointer-events-none absolute w-[272px] rounded-xl border border-white/12 bg-[#050608]/85 px-3.5 py-3 shadow-[0_18px_50px_rgba(0,0,0,0.6)] backdrop-blur-md"
              style={{ left: hit.x + 18, top: hit.y - 18 }}
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#2a2210] px-1.5 py-0.5 text-[11.5px] font-medium text-[#ffcf70]">
                  <History className="size-3" /> Came back
                </span>
                <span className="text-[13px] font-medium text-white capitalize">{hit.a.component}</span>
              </div>
              <div className="mt-2 text-[13px] text-white/80">
                {CENTER_NAMES[hit.a.earlier_center] ?? hit.a.earlier_center} {hit.a.earlier_year} → {CENTER_NAMES[hit.a.later_center] ?? hit.a.later_center} {hit.a.later_year}
              </div>
              <div className="mt-0.5 text-[12.5px] text-white/45">
                {hit.a.later_year - hit.a.earlier_year} years later · {CONSEQUENCE[hit.a.later_consequence] ?? hit.a.later_consequence}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_18%_78%,rgba(5,6,8,0.88),rgba(5,6,8,0.4)_45%,transparent_75%)]" />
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
          className="hero-in max-w-[16ch] text-[clamp(3rem,1.6rem+6vw,7rem)] leading-[0.95] font-semibold tracking-[-0.045em]"
        >
          NASA learned it.{" "}
          <span className="hero-in block text-white/45 [animation-delay:380ms]">Then learned it again.</span>
        </h1>
        <p className="hero-in mt-7 max-w-[40ch] text-[clamp(1.1rem,0.95rem+0.5vw,1.35rem)] leading-[1.5] text-white/75 [text-shadow:0_0_18px_#050608,0_0_6px_#050608] [animation-delay:560ms]">
          Check your mission plan against 2,117 NASA lessons before it repeats.
        </p>
        <div className="hero-in mt-9 flex flex-wrap gap-3 [animation-delay:680ms]">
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
            <GitHubIcon className="size-[18px]" /> View on GitHub
          </a>
        </div>
      </motion.div>
    </section>
  );
}


export function Landing() {
  const graph = data.graph as Graph;
  return (
    <MotionConfig reducedMotion="user">
      <main id="top" className="min-h-dvh overflow-x-clip bg-[#050608] text-white">
        <Nav repo={REPO} />
        <Hero />

        {/* 1b · Watch: the film */}
        <FilmSection />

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
        <HowItWorks run={RUN} />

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
                <p className="mt-6 max-w-[40ch] text-[17px] leading-[1.55] text-black/65">
                  The whole graph is{" "}
                  <span className="font-mono text-[15px] text-black">data/lessons.rl</span>,
                  committed to the repo.
                </p>
                <ul className="mt-8 flex flex-wrap gap-2">
                  {["Read-only", "Runs offline", "Cypher on every screen"].map((b) => (
                    <li key={b} className="inline-flex items-center gap-1.5 rounded-full border border-black/15 bg-white px-3.5 py-1.5 text-[14px] font-medium">
                      <Check className="size-3.5 text-[#0a6f86]" strokeWidth={2.5} /> {b}
                    </li>
                  ))}
                </ul>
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
                      <NumberTicker value={Number(v.replace(",", ""))} className="font-sans tracking-[-0.03em] text-[#0a0a0a]" />
                    </div>
                    <div className="mt-1 text-[13.5px] text-black/55">{l}</div>
                  </div>
                ))}
                <figure className="col-span-2 border-r border-b border-black/15 bg-white sm:col-span-3"><figcaption className="border-b border-black/10 px-5 py-2.5 font-mono text-[12px] text-black/45 sm:px-6">silos.cypher</figcaption><pre className="overflow-x-auto p-5 font-mono text-[12.5px] leading-[1.6] text-black/80 sm:col-span-3 sm:p-6">{`MATCH (l:Lesson)-[:INVOLVES]->(:Component)-[:KIND_OF*0..1]->(c:Component)
MATCH (l)-[:FAILED_BY]->(f:FailureMode)
WITH c, f, collect(DISTINCT l.center) AS centers, collect(l.number) AS ns
WHERE size(centers) >= 3
OPTIONAL MATCH (a:Lesson)-[x:REFERENCES]->(b:Lesson)
  WHERE a.number IN ns AND b.number IN ns
WITH c, f, centers, count(x) AS links WHERE links = 0
RETURN c.name, f.name, centers          // 637 silos`}</pre></figure>
              </div>
            </div>
          </div>
        </section>

        {/* 6 · Prove: the honest eval */}
        <EvalSection repo={REPO} lessons={LESSONS} risks={RISKS} />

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
                <GitHubIcon className="size-[18px]" /> View on GitHub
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
