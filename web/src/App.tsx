import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { CommandPalette } from '@/components/CommandPalette'
import { PageHeader, Sidebar, type Section } from '@/components/shell'
import type { Turn } from '@/components/thread/types'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { api, askAgent, premortemStream, type Health, type Query, type StageEvent } from '@/lib/api'
import { go, useRoute } from '@/lib/router'
import { chats } from '@/lib/chats'
import { runs, titleFor } from '@/lib/runs'
import { AskPage } from '@/pages/Ask'
import { Landing } from '@/landing/Landing'
import { CameBackPage } from '@/pages/CameBack'
import { GraphPage } from '@/pages/GraphPage'
import { LessonPage, LessonsPage } from '@/pages/Lessons'
import { RunsPage } from '@/pages/Runs'
import { SilosPage } from '@/pages/Silos'
import { NewRun } from '@/pages/NewRun'
import { RunView } from '@/pages/RunView'

const uid = () => Math.random().toString(36).slice(2, 10)
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

export default function App() {
  const route = useRoute()
  const [health, setHealth] = useState<Health | null>(null)
  const [search, setSearch] = useState(false)
  const [running, setRunning] = useState<{ plan: string; asOf: string | null; events: StageEvent[]; done: boolean } | null>(null)
  const [runError, setRunError] = useState<string | null>(null)
  const [turns, setTurns] = useState<Turn[]>([])
  const abortRef = useRef<AbortController | null>(null)
  const runAbort = useRef<AbortController | null>(null)
  const [draft, setDraft] = useState<string | undefined>(undefined)
  const [chatId, setChatId] = useState<string | null>(null)

  useEffect(() => {
    let tries = 0
    const load = () => api.health().then(setHealth, () => ++tries < 5 && setTimeout(load, 1500)) // the server may still be starting
    load()
  }, [])

  const [head, id] = route.path

  // Chat history: /ask/<id> opens a saved conversation, bare /ask starts a new one.
  useEffect(() => {
    if (head !== 'ask' || turns.some((t) => t.status === 'streaming')) return
    if (id && id !== chatId) {
      setChatId(id)
      setTurns(chats.get(id)?.turns ?? [])
    } else if (!id && chatId) {
      setChatId(null)
      setTurns([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [head, id])
  useEffect(() => {
    if (chatId && !turns.some((t) => t.status === 'streaming')) chats.put(chatId, turns)
  }, [turns, chatId])
  const section: Section = (['runs', 'silos', 'came-back', 'ask', 'lessons', 'graph'].includes(head) ? head : 'new') as Section
  const onSearch = () => setSearch(true)

  const runPlan = async (input: string | File, asOf: string | null) => {
    const plan = typeof input === 'string' ? input : `Reading ${input.name}…`
    setRunError(null)
    setRunning({ plan, asOf, events: [], done: false })
    if (typeof input === 'string') setDraft(input)
    go('/new')
    const ctrl = new AbortController()
    runAbort.current = ctrl
    try {
      const onStage = (e: StageEvent) => setRunning((r) => (r ? { ...r, events: [...r.events, e] } : r))
      const result = typeof input === 'string' ? await premortemStream(input, asOf, onStage, ctrl.signal) : await api.premortemUpload(input, asOf, ctrl.signal)
      // Let the last stage land before the report replaces it.
      setRunning((r) => (r ? { ...r, done: true } : r))
      await new Promise((ok) => setTimeout(ok, 1600))
      if (ctrl.signal.aborted) return
      const text = result.text ?? plan
      const { run, saved } = runs.add({ title: titleFor(text, result.profile.summary), plan: text, asOf, result })
      if (!saved) toast('This run is kept until you close the tab (browser storage is full or blocked).')
      setDraft(undefined)
      go(`/runs/${run.id}`, { risk: 1 })
    } catch (e) {
      if (ctrl.signal.aborted) return
      setRunError(`${errText(e)}. Your plan is still in the box: edit it and run again.`)
    } finally {
      setRunning(null)
    }
  }

  const ask = async (question: string) => {
    const turn: Turn = { id: uid(), question, steps: [], answer: '', status: 'streaming', queries: [], graph: null, askedAt: new Date() }
    const history = turns.flatMap((t) => [
      { role: 'user' as const, content: t.question },
      { role: 'assistant' as const, content: t.answer },
    ])
    setTurns((ts) => [...ts, turn])
    if (!chatId) {
      const cid = chats.newId()
      setChatId(cid)
      go(`/ask/${cid}`, {}, true)
    }
    const update = (fn: (t: Turn) => Turn) => setTurns((ts) => ts.map((t) => (t.id === turn.id ? fn(t) : t)))
    const ctrl = new AbortController()
    abortRef.current = ctrl
    try {
      await askAgent(
        [...history.filter((m) => m.content), { role: 'user', content: question }],
        (ev) => {
          if (ev.type === 'text') update((t) => ({ ...t, answer: t.answer + ev.delta }))
          else if (ev.type === 'tool_call') update((t) => ({ ...t, steps: [...t.steps, { id: ev.id, name: ev.name, input: ev.input, status: 'running', startedAt: performance.now() }] }))
          else if (ev.type === 'tool_result') {
            const queries: Query[] = ev.queries ?? []
            update((t) => ({
              ...t,
              steps: t.steps.map((s) => (s.id === ev.id && s.status === 'running' ? { ...s, status: 'done', ms: ev.ms ?? performance.now() - s.startedAt, summary: ev.summary, queries: queries.length, error: ev.summary.startsWith('error') } : s)),
              queries: [...t.queries, ...queries],
            }))
          } else if (ev.type === 'done') update((t) => ({ ...t, status: 'done', graph: ev.graph?.nodes?.length ? ev.graph : t.graph }))
          else if (ev.type === 'error') update((t) => ({ ...t, status: 'error', error: ev.message }))
        },
        ctrl.signal,
      )
      update((t) => (t.status === 'streaming' ? { ...t, status: 'done' } : t))
    } catch (e) {
      if (!ctrl.signal.aborted) update((t) => ({ ...t, status: 'error', error: errText(e) }))
    }
  }
  const stop = () => {
    abortRef.current?.abort()
    setTurns((ts) => ts.map((t) => (t.status === 'streaming' ? { ...t, status: 'done', answer: t.answer || '_Stopped._' } : t)))
  }

  const from = route.query.get('from')
  let screen
  if (head === 'runs' && id) screen = <RunView run={runs.get(id)} riskIndex={Number(route.query.get('risk') ?? 1) - 1} section="runs" onSearch={onSearch} />
  else if (head === 'runs') screen = <RunsPage section="runs" onSearch={onSearch} />
  else if (head === 'graph') screen = <GraphPage section="graph" onSearch={onSearch} component={route.query.get('c') ?? ''} mission={route.query.get('m') ?? ''} />
  else if (head === 'silos') screen = <SilosPage section="silos" onSearch={onSearch} component={route.query.get('c') ?? ''} index={Number(route.query.get('i') ?? 0)} />
  else if (head === 'came-back') screen = <CameBackPage section="came-back" onSearch={onSearch} component={route.query.get('c') ?? ''} index={Number(route.query.get('i') ?? 0)} />
  else if (head === 'lessons' && id) screen = <LessonPage section="lessons" onSearch={onSearch} number={id} />
  else if (head === 'lessons') screen = <LessonsPage section="lessons" onSearch={onSearch} q={route.query.get('q') ?? ''} n={route.query.get('n') ?? undefined} c={route.query.get('c') ?? undefined} />
  else if (head === 'ask') screen = <AskPage section="ask" onSearch={onSearch} turns={turns} busy={turns.some((t) => t.status === 'streaming')} agent={!!health?.agent} onAsk={ask} onStop={stop} onRetry={(tid) => { const t = turns.find((x) => x.id === tid); setTurns((ts) => ts.filter((x) => x.id !== tid)); if (t) ask(t.question) }} />
  else
    screen = (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <PageHeader section="new" onSearch={onSearch} crumbs={[{ label: running ? 'Running' : 'New pre-mortem' }]} />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <NewRun key={from ?? 'new'} running={running} error={runError} onRun={runPlan} onCancel={() => (runAbort.current?.abort(), setRunning(null))} initial={from ? (runs.get(from)?.plan ?? '') : draft} />
        </main>
      </div>
    )

  // The landing page owns the whole window: no sidebar, its own header.
  if (!head || head === 'home')
    return (
      <TooltipProvider delayDuration={300} skipDelayDuration={200}>
        <Landing />
        <CommandPalette open={search} onOpenChange={setSearch} />
        <Toaster position="bottom-right" />
      </TooltipProvider>
    )

  return (
    <TooltipProvider delayDuration={300} skipDelayDuration={200}>
      <div className="flex h-dvh">
        <Sidebar section={section} runId={head === 'runs' ? id : undefined} chatId={head === 'ask' ? id : undefined} onSearch={onSearch} />
        {screen}
      </div>
      <CommandPalette open={search} onOpenChange={setSearch} />
      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
