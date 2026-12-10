import { useSyncExternalStore } from 'react'
import type { Premortem } from './api'

export interface Run {
  id: string
  title: string
  plan: string
  asOf: string | null
  createdAt: number
  result: Premortem
}

const KEY = 'hindsight-runs'
const MAX = 12
let memory: Run[] | null = null
const listeners = new Set<() => void>()

function load(): Run[] {
  if (memory) return memory
  try {
    memory = JSON.parse(localStorage.getItem(KEY) || '[]') as Run[]
  } catch {
    memory = []
  }
  return memory
}

function save(runs: Run[]): boolean {
  memory = runs
  listeners.forEach((l) => l())
  try {
    localStorage.setItem(KEY, JSON.stringify(runs))
    return true
  } catch {
    return false // storage full or blocked: the run still lives in memory for this visit
  }
}

/** Title from the plan's own words: its first clause, trimmed. */
export function titleFor(plan: string, summary?: string): string {
  const first = plan.replace(/\s+/g, ' ').trim().split(/[.:;]/)[0]
  const base = first.length >= 12 ? first : summary || first
  return base.length > 60 ? `${base.slice(0, 57).trimEnd()}…` : base
}

export const runs = {
  all: load,
  get: (id: string) => load().find((r) => r.id === id) ?? null,
  add(run: Omit<Run, 'id' | 'createdAt'>): { run: Run; saved: boolean } {
    const full: Run = { ...run, id: Math.random().toString(36).slice(2, 9), createdAt: Date.now() }
    const saved = save([full, ...load()].slice(0, MAX))
    return { run: full, saved }
  },
  remove: (id: string) => save(load().filter((r) => r.id !== id)),
  rename: (id: string, title: string) => save(load().map((r) => (r.id === id ? { ...r, title: title.trim() || r.title } : r))),
  /** Put a deleted run back where it was (Undo). */
  restore: (run: Run) => save([...load().filter((r) => r.id !== run.id), run].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX)),
}

export function useRuns(): Run[] {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    load,
    load,
  )
}

export function ago(ts: number): string {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000))
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.round(s / 60)}m`
  if (s < 86400) return `${Math.round(s / 3600)}h`
  return `${Math.round(s / 86400)}d`
}
