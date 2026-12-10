// Types and calls for the Hindsight FastAPI backend.

export type NodeType = 'Plan' | 'Lesson' | 'Component' | 'FailureMode' | 'Center' | 'Mission' | 'Subsystem' | 'Directorate'

export interface GraphNode {
  id: string
  type: NodeType
  label: string
  number?: string
  center?: string | null
  year?: number | null
  consequence?: string | null
  recurrence_control?: boolean | null
  role?: string | null
}

export interface GraphEdge {
  from: string
  to: string
  label: string
  score?: number
  years?: number
  lessons?: number
}

export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export interface Query {
  query: string
  params: Record<string, unknown>
  runs: number
}

export interface Lesson {
  number: string
  title: string
  center: string
  year: number
  date?: string
  event_type?: string
  consequence?: string
  risk?: string
  check?: string
  url?: string
  recurrence_control?: boolean
  score?: number
  why?: string[]
}

export interface SiloHit {
  component: string
  centers: string[]
  lessons: number
  first: number
  last: number
}

export interface RecurrenceHit {
  component: string
  earlier: string
  earlier_center: string
  earlier_year: number
  later: string
  later_center: string
  later_year: number
  later_title: string
}

export interface Risk {
  failure_mode: string
  score: number
  n_lessons: number
  centers: string[]
  years: [number, number]
  severe: number
  lessons: Lesson[]
  silo: SiloHit | null
  recurrence: RecurrenceHit | null
  checklist: string[]
}

export interface Premortem {
  profile: {
    summary?: string
    subsystems: string[]
    phases: string[]
    components: string[]
    missions: string[]
    profiled_by: string
    components_in_graph: Record<string, string>
  }
  as_of?: string | null
  retrieval: string
  n_matched?: number
  n_centers?: number
  risks: Risk[]
  lessons: Lesson[]
  graph?: Graph
  queries?: Query[]
  text?: string
  filename?: string
  note?: string
  error?: string
}

export interface Silo {
  component: string
  failure_mode: string
  centers: string[]
  n_centers: number
  n_lessons: number
  lessons: { number: string; center: string; year: number; title: string; consequence: string }[]
  first: number
  last: number
  links: number
}

export interface Recurrence {
  earlier: string
  earlier_title: string
  earlier_center: string
  earlier_year: number
  later: string
  later_title: string
  later_center: string
  later_year: number
  later_consequence: string
  components: string[]
  failures: string[]
  later_cites_earlier: boolean
}

export interface LessonDetail {
  lesson: Lesson & {
    abstract: string
    driving_event: string
    lesson: string
    recommendation: string
    evidence: string
    repeat_of_earlier: boolean
    repeat_quote: string
  }
  tags: Record<string, string[]>
  related: (Lesson & { components: string[]; failures: string[]; linked: boolean })[]
  graph?: Graph
  queries?: Query[]
}

export interface Health {
  ok: boolean
  stats: {
    counts: Record<'Lesson' | 'Center' | 'Subsystem' | 'FailureMode' | 'Component' | 'Mission', number>
    centers: { abr: string; name: string; lessons: number }[]
    failure_modes: { name: string; lessons: number }[]
    subsystems: string[]
    years: { first: number; last: number }
  }
  model: string
  agent: boolean
  store: string
}

export type AgentEvent =
  | { type: 'tool_call'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; id: string; name: string; summary: string; graph?: Graph | null; queries?: Query[] | null; premortem?: Premortem; ms?: number }
  | { type: 'text'; delta: string }
  | { type: 'done'; graph: Graph; usage: { input_tokens: number; output_tokens: number } }
  | { type: 'error'; message: string }

async function getJSON<T>(url: string): Promise<T> {
  const res = await fetch(url)
  const body = await res.json()
  if (!res.ok || body?.error) throw new Error(body?.error || `Request failed (${res.status})`)
  return body as T
}

async function postJSON<T>(url: string, payload: unknown, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal })
  const body = await res.json()
  if (!res.ok || body?.error) throw new Error(body?.error || `Request failed (${res.status})`)
  return body as T
}

const q = (params: Record<string, string | number | undefined | null>) =>
  new URLSearchParams(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  ).toString()

export type Neighbourhood = { focus: { type: 'Component' | 'Mission'; name: string }; graph: Graph; lessons: number; centres: number; links: number; queries?: Query[] }
export type Silos = { silos: Silo[]; graph?: Graph; queries?: Query[]; note?: string }
export type Recurrences = { recurrences: Recurrence[]; graph?: Graph; queries?: Query[] }

export const api = {
  health: () => getJSON<Health>('/api/health'),
  premortem: (plan: string, asOf?: string | null, signal?: AbortSignal) => postJSON<Premortem>('/api/premortem', { plan, as_of: asOf || null }, signal).then((r) => ({ ...r, text: plan })),
  async premortemUpload(file: File, asOf?: string | null, signal?: AbortSignal): Promise<Premortem> {
    const form = new FormData()
    form.append('file', file)
    if (asOf) form.append('as_of', asOf)
    const res = await fetch('/api/premortem/upload', { method: 'POST', body: form, signal })
    const body = await res.json()
    if (!res.ok || body?.error) throw new Error(body?.error || 'Upload failed')
    return body
  },
  silos: (p: { component?: string; subsystem?: string; min_centers?: number } = {}) => getJSON<Silos>(`/api/silos?${q({ ...p, limit: 20 })}`),
  recurrences: (p: { component?: string; failure_mode?: string } = {}) => getJSON<Recurrences>(`/api/recurrences?${q({ ...p, limit: 20 })}`),
  lesson: (n: string) => getJSON<LessonDetail>(`/api/lesson?${q({ n })}`),
  suggest: (text: string) => getJSON<{ components: { name: string; lessons: number }[]; missions: { name: string; lessons: number }[] }>(`/api/graph/suggest?${q({ q: text, limit: 6 })}`),
  graph: (p: { component?: string; mission?: string }) => getJSON<Neighbourhood>(`/api/graph?${q({ ...p, limit: 24 })}`),
  search: (text: string, limit = 8, center?: string) => getJSON<{ results: Lesson[] }>(`/api/search?${q({ q: text, limit, center })}`),
}

/** Stream the agent's events (server-sent events over a POST). */
export type StageEvent =
  | { type: 'stage'; stage: 'profile'; components: string[]; subsystems: string[]; missions: string[]; summary: string; by: string }
  | { type: 'stage'; stage: 'matched'; components: string[]; map: Record<string, string>; subsystems: string[]; missions: string[] }
  | { type: 'stage'; stage: 'graph'; lessons: number; by_component: number }
  | { type: 'stage'; stage: 'lessons'; matched: number; similar_text: number; centres: Record<string, number> }
  | { type: 'stage'; stage: 'risks'; risks: { failure_mode: string; n_lessons: number; centres: number; severe: number; silo: boolean; recurrence: boolean }[] }

/** Read a Server-Sent Events body, one JSON object per `data:` line. */
async function readEvents<T>(res: Response, onEvent: (e: T) => void) {
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const chunks = buffer.split('\n\n')
    buffer = chunks.pop() ?? ''
    for (const chunk of chunks) {
      const line = chunk.trim()
      if (line.startsWith('data:')) {
        try {
          onEvent(JSON.parse(line.slice(5)) as T)
        } catch {
          /* a malformed line is skipped, the stream goes on */
        }
      }
    }
  }
}

/** The pre-mortem, streamed stage by stage; resolves with the full result. */
export async function premortemStream(plan: string, asOf: string | null, onStage: (e: StageEvent) => void, signal?: AbortSignal): Promise<Premortem> {
  const res = await fetch('/api/premortem/stream', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ plan, as_of: asOf || null }), signal })
  if (!res.ok || !res.body) throw new Error(`The pre-mortem failed (${res.status})`)
  let result: (Premortem & { error?: string }) | null = null
  let failure = ''
  await readEvents<StageEvent | { type: 'result'; result: Premortem & { error?: string } } | { type: 'error'; message: string }>(res, (e) => {
    if (e.type === 'stage') onStage(e)
    else if (e.type === 'result') result = e.result
    else if (e.type === 'error') failure = e.message
  })
  const r = result as (Premortem & { error?: string }) | null
  if (failure || !r) throw new Error(failure || 'The stream ended without a result')
  if (r.error) throw new Error(r.error)
  return { ...r, text: plan }
}

export async function askAgent(
  messages: { role: 'user' | 'assistant'; content: string }[],
  onEvent: (e: AgentEvent) => void,
  signal?: AbortSignal,
) {
  const res = await fetch('/api/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages }),
    signal,
  })
  if (!res.ok || !res.body) {
    const body = await res.json().catch(() => ({}))
    onEvent({ type: 'error', message: body?.error || `The agent is unavailable (${res.status}).` })
    return
  }
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const chunks = buffer.split('\n\n')
    buffer = chunks.pop() ?? ''
    for (const chunk of chunks) {
      const line = chunk.trim()
      if (line.startsWith('data:')) {
        try {
          onEvent(JSON.parse(line.slice(5)))
        } catch {
          /* ignore a malformed frame */
        }
      }
    }
  }
}
