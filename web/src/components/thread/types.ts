import type { Graph, Premortem, Query } from '../../lib/api'

export interface Step {
  id: string
  name: string
  input: Record<string, unknown>
  status: 'running' | 'done'
  startedAt: number
  ms?: number
  summary?: string
  queries?: number
  error?: boolean
}

export interface Turn {
  id: string
  question: string
  steps: Step[]
  answer: string
  status: 'streaming' | 'done' | 'error'
  error?: string
  queries: Query[]
  graph: Graph | null
  premortem?: Premortem
  askedAt: Date
}
