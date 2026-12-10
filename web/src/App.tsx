import * as Dialog from '@radix-ui/react-dialog'
import { Network, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { EvidencePanel, type Evidence } from './components/evidence/EvidencePanel'
import { LessonSheet } from './components/evidence/LessonSheet'
import { RecurrenceView } from './components/explore/RecurrenceView'
import { SiloView } from './components/explore/SiloView'
import { EXAMPLE_QUESTIONS, Home } from './components/Home'
import { Composer, PlanInput } from './components/inputs'
import { PremortemReport } from './components/premortem/PremortemReport'
import { Rail, type Mode } from './components/Rail'
import { TurnView } from './components/thread/TurnView'
import type { Turn } from './components/thread/types'
import { Button, Spinner, TooltipProvider } from './components/ui'
import { api, askAgent, type Graph, type Health, type Premortem, type Query } from './lib/api'
import { fmtInt } from './lib/utils'

const EMPTY: Evidence = { title: null, graph: null, queries: [] }

function mergeGraph(a: Graph | null, b?: Graph | null): Graph | null {
  if (!b) return a
  if (!a) return b
  const nodes = new Map(a.nodes.map((n) => [n.id, n]))
  for (const n of b.nodes) nodes.set(n.id, { ...nodes.get(n.id), ...n, role: nodes.get(n.id)?.role ?? n.role })
  const edges = new Map(a.edges.map((e) => [`${e.from}|${e.to}|${e.label}`, e]))
  for (const e of b.edges) edges.set(`${e.from}|${e.to}|${e.label}`, e)
  return { nodes: [...nodes.values()], edges: [...edges.values()] }
}

/** Just the part of the pre-mortem graph behind one risk: its lessons, what they share with the plan, and the plan. */
function focusRisk(graph: Graph | undefined, failureMode: string): Graph | null {
  if (!graph) return null
  const fm = `FailureMode:${failureMode}`
  const lessons = new Set(graph.edges.filter((e) => e.to === fm).map((e) => e.from))
  if (!lessons.size) return graph
  const keep = new Set([fm, ...lessons])
  for (const e of graph.edges) if (lessons.has(e.from) && e.label !== 'FAILED_BY') keep.add(e.to)
  for (const e of graph.edges) if (e.label === 'KIND_OF' && (keep.has(e.from) || keep.has(e.to))) (keep.add(e.from), keep.add(e.to))
  if (graph.nodes.some((n) => n.type === 'Plan')) keep.add('Plan:Your plan')
  const edges = graph.edges.filter((e) => keep.has(e.from) && keep.has(e.to) && (e.from !== 'Plan:Your plan' || keep.has(e.to)))
  const used = new Set(edges.flatMap((e) => [e.from, e.to]))
  return { nodes: graph.nodes.filter((n) => keep.has(n.id) && (used.has(n.id) || n.id === fm)), edges }
}

const uid = () => Math.random().toString(36).slice(2, 10)
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [mode, setMode] = useState<Mode>('premortem')
  const [started, setStarted] = useState(false)
  const [result, setResult] = useState<Premortem | null>(null)
  const [openRisk, setOpenRisk] = useState<number | null>(0)
  const [turns, setTurns] = useState<Turn[]>([])
  const [evidence, setEvidence] = useState<Evidence>(EMPTY)
  const [loading, setLoading] = useState(false)
  const [sheet, setSheet] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [about, setAbout] = useState(false)
  const [mobileEvidence, setMobileEvidence] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null))
  }, [])

  const busy = loading || turns.some((t) => t.status === 'streaming')
  const hasEvidence = !!evidence.graph?.nodes.length || evidence.queries.length > 0

  const go = (m: Mode) => {
    setMode(m)
    setStarted(true)
    setError(null)
    if (m === 'premortem' && result) showRisk(result, openRisk)
    if (m === 'ask') setEvidence(turns.length ? { title: 'Answer', graph: turns.at(-1)?.graph ?? null, queries: turns.flatMap((t) => t.queries) } : EMPTY)
    if (m === 'premortem' && !result) setEvidence(EMPTY)
  }

  const reset = () => {
    abortRef.current?.abort()
    setStarted(false)
    setResult(null)
    setTurns([])
    setEvidence(EMPTY)
    setError(null)
  }

  const showRisk = (r: Premortem, i: number | null) => {
    const risk = i === null ? null : r.risks[i]
    setEvidence({
      title: risk ? risk.failure_mode : 'Pre-mortem',
      graph: risk ? focusRisk(r.graph, risk.failure_mode) : (r.graph ?? null),
      queries: r.queries ?? [],
    })
  }

  const runPlan = async (input: string | File, asOf: string | null) => {
    setMode('premortem')
    setStarted(true)
    setLoading(true)
    setError(null)
    setResult(null)
    setEvidence(EMPTY)
    try {
      const r = typeof input === 'string' ? await api.premortem(input, asOf) : await api.premortemUpload(input, asOf)
      setResult(r)
      setOpenRisk(r.risks.length ? 0 : null)
      showRisk(r, r.risks.length ? 0 : null)
    } catch (e) {
      setError(errText(e))
    } finally {
      setLoading(false)
    }
  }

  const ask = async (question: string) => {
    setMode('ask')
    setStarted(true)
    setError(null)
    setEvidence((e) => (mode === 'ask' ? e : EMPTY))
    const turn: Turn = { id: uid(), question, steps: [], answer: '', status: 'streaming', queries: [], graph: null, askedAt: new Date() }
    const history = turns.flatMap((t) => [
      { role: 'user' as const, content: t.question },
      { role: 'assistant' as const, content: t.answer },
    ])
    setTurns((ts) => [...ts, turn])
    const update = (fn: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === turn.id ? fn(t) : t)))
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      await askAgent(
        [...history.filter((m) => m.content), { role: 'user', content: question }],
        (ev) => {
          if (ev.type === 'text') update((t) => ({ ...t, answer: t.answer + ev.delta }))
          else if (ev.type === 'tool_call')
            update((t) => ({ ...t, steps: [...t.steps, { id: ev.id, name: ev.name, input: ev.input, status: 'running', startedAt: performance.now() }] }))
          else if (ev.type === 'tool_result') {
            const queries: Query[] = ev.queries ?? []
            update((t) => ({
              ...t,
              steps: t.steps.map((s) =>
                s.id === ev.id && s.status === 'running'
                  ? { ...s, status: 'done', ms: performance.now() - s.startedAt, summary: ev.summary, queries: queries.length, error: ev.summary.startsWith('error') }
                  : s,
              ),
              queries: [...t.queries, ...queries],
              graph: mergeGraph(t.graph, ev.graph),
              premortem: ev.premortem ?? t.premortem,
            }))
            setEvidence((e) => ({ title: 'Answer', graph: mergeGraph(e.graph, ev.graph), queries: [...e.queries, ...queries] }))
          } else if (ev.type === 'done') update((t) => ({ ...t, status: 'done' }))
          else if (ev.type === 'error') update((t) => ({ ...t, status: 'error', error: ev.message }))
        },
        ctrl.signal,
      )
      update((t) => (t.status === 'streaming' ? { ...t, status: 'done' } : t))
    } catch (e) {
      if (!ctrl.signal.aborted) update((t) => ({ ...t, status: 'error', error: errText(e) }))
    }
  }

  useEffect(() => {
    if (mode === 'ask') scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [turns, mode])

  const panel = <EvidencePanel evidence={evidence} onOpenLesson={setSheet} />

  return (
    <TooltipProvider>
      <div className="grid h-full grid-cols-[56px_minmax(0,1fr)] lg:grid-cols-[56px_minmax(0,1fr)_auto]">
        <Rail mode={started ? mode : null} onMode={go} onHome={reset} onAbout={() => setAbout(true)} />

        <main ref={scrollRef} className="relative min-h-0 overflow-y-auto">
          {!started ? (
            <Home health={health} busy={busy} onPlan={runPlan} onPlanFile={runPlan} onMode={go} onAsk={ask} />
          ) : (
            <div className="mx-auto flex min-h-full w-full max-w-[780px] flex-col px-6">
              {hasEvidence && (
                <div className="no-print sticky top-0 z-20 -mx-6 flex justify-end bg-paper/85 px-6 py-2 backdrop-blur lg:hidden">
                  <Button size="sm" onClick={() => setMobileEvidence(true)}>
                    <Network className="size-3.5" /> Evidence
                  </Button>
                </div>
              )}
              {error && (
                <p role="alert" className="mt-4 rounded-lg bg-danger-soft px-3 py-2 text-[13px] text-danger">
                  {error}
                </p>
              )}

              {mode === 'premortem' && (
                <div className="pt-8 pb-16">
                  {loading ? (
                    <div className="flex items-center gap-2 pt-16 text-[15px]">
                      <Spinner className="text-muted" /> <span className="shimmer">Reading the plan and walking the lessons graph</span>
                    </div>
                  ) : result ? (
                    <PremortemReport
                      result={result}
                      openRisk={openRisk}
                      onOpenRisk={(i) => (setOpenRisk(i), showRisk(result, i))}
                      onLesson={setSheet}
                      onAgain={() => (setResult(null), setEvidence(EMPTY))}
                    />
                  ) : (
                    <>
                      <h1 className="mb-5 text-[26px] font-semibold tracking-[-0.02em] text-ink">Pre-mortem a plan</h1>
                      <PlanInput onText={runPlan} onFile={runPlan} busy={busy} />
                    </>
                  )}
                </div>
              )}

              {mode === 'silos' && (
                <div className="pt-8 pb-16">
                  <SiloView onLesson={setSheet} onResult={(r, title) => setEvidence({ title, graph: r.graph ?? null, queries: r.queries ?? [] })} />
                </div>
              )}

              {mode === 'recurrences' && (
                <div className="pt-8 pb-16">
                  <RecurrenceView onLesson={setSheet} onResult={(r, title) => setEvidence({ title, graph: r.graph ?? null, queries: r.queries ?? [] })} />
                </div>
              )}

              {mode === 'ask' && (
                <>
                  <div className="flex-1 pt-8">
                    {turns.length === 0 && (
                      <div className="pt-8">
                        <h1 className="text-[26px] font-semibold tracking-[-0.02em] text-ink">Ask the lessons</h1>
                        <p className="mt-2 text-[15px] text-ink-2">The agent answers only from the graph, and cites every lesson it uses.</p>
                        <ul className="mt-5 space-y-2">
                          {EXAMPLE_QUESTIONS.map((q) => (
                            <li key={q}>
                              <button type="button" onClick={() => ask(q)} disabled={busy || !health?.agent} className="press rounded-lg border border-rule bg-surface px-3 py-2 text-left text-[14px] text-ink-2 shadow-card hover:border-rule-strong hover:text-ink disabled:opacity-50">
                                {q}
                              </button>
                            </li>
                          ))}
                        </ul>
                        {health && !health.agent && <p className="mt-4 text-[13px] text-muted">Set GEMINI_API_KEY in .env to use the agent.</p>}
                      </div>
                    )}
                    {turns.map((t) => (
                      <TurnView key={t.id} turn={t} onCite={setSheet} />
                    ))}
                  </div>
                  <div className="no-print sticky bottom-0 -mx-6 bg-gradient-to-t from-paper from-70% to-transparent px-6 pt-6 pb-5">
                    <Composer onSend={ask} busy={busy} placeholder="Ask about a component, a mission, a centre, or paste a plan" />
                  </div>
                </>
              )}
            </div>
          )}
        </main>

        <AnimatePresence initial={false}>
          {started && hasEvidence && (
            <motion.aside
              key="evidence"
              initial={{ opacity: 0, transform: 'translateX(24px)' }}
              animate={{ opacity: 1, transform: 'translateX(0px)' }}
              exit={{ opacity: 0, transform: 'translateX(12px)', transition: { duration: 0.15 } }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="no-print hidden h-full w-[min(46vw,760px)] min-w-[440px] border-l border-rule lg:block"
            >
              {panel}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <Dialog.Root open={mobileEvidence} onOpenChange={setMobileEvidence}>
        <Dialog.Portal>
          <Dialog.Content className="fixed inset-0 z-40 flex flex-col bg-paper lg:hidden">
            <div className="flex items-center justify-between border-b border-rule px-4 py-2">
              <Dialog.Title className="text-[16px] font-semibold">Evidence</Dialog.Title>
              <Dialog.Description className="sr-only">The graph, lessons and Cypher behind the answer</Dialog.Description>
              <Dialog.Close className="press rounded-md p-2 text-muted hover:text-ink" aria-label="Close">
                <X className="size-4" />
              </Dialog.Close>
            </div>
            <div className="min-h-0 flex-1">{panel}</div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <LessonSheet number={sheet} onClose={() => setSheet(null)} onOpen={setSheet} />

      <Dialog.Root open={about} onOpenChange={setAbout}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/20 data-[state=open]:animate-[fade-in_200ms_ease-out]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(540px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-rule bg-surface p-6 shadow-lift data-[state=open]:animate-[tip-in_250ms_var(--ease-out)]">
            <Dialog.Title className="text-[20px] font-semibold text-ink">About Hindsight</Dialog.Title>
            <Dialog.Description asChild>
              <div className="mt-3 space-y-3 text-[14px] text-ink-2">
                <p>
                  The whole graph lives in one embedded <strong>Relate</strong> file, <code className="font-mono text-[12.5px]">data/lessons.rl</code>
                  {health
                    ? `: ${fmtInt(health.stats.counts.Lesson)} lessons, ${fmtInt(health.stats.counts.Component)} components, ${health.stats.counts.FailureMode} failure modes, ${fmtInt(health.stats.counts.Mission)} missions, ${health.stats.counts.Center} centres.`
                    : '.'}{' '}
                  Every answer is Cypher you can read in the Cypher tab.
                </p>
                <p>
                  Lessons come from NASA's public Lessons Learned Information System (llis.nasa.gov), a US Government work. Gemini tagged each lesson with a fixed vocabulary of subsystems, failure
                  modes, phases and causes, so lessons from different centres meet at the same nodes.
                </p>
                <p className="text-muted">
                  Not affiliated with or endorsed by NASA. A research aid for reviews, not a safety certification.{health ? ` Model: ${health.model}${health.agent ? '' : ' (no key set)'}.` : ''}
                </p>
              </div>
            </Dialog.Description>
            <Dialog.Close asChild>
              <Button className="mt-5" variant="primary">
                Close
              </Button>
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </TooltipProvider>
  )
}
