import { useSyncExternalStore } from 'react'
import type { Turn } from '@/components/thread/types'

/** Ask conversations, kept in this browser like runs. Saved when no answer is streaming. */
export interface Chat {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  turns: Turn[]
}

const KEY = 'hindsight-chats'
const MAX = 20
let memory: Chat[] | null = null
const listeners = new Set<() => void>()

function load(): Chat[] {
  if (memory) return memory
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]') as Chat[]
    memory = raw.map((c) => ({ ...c, turns: c.turns.map((t) => ({ ...t, askedAt: new Date(t.askedAt) })) }))
  } catch {
    memory = []
  }
  return memory
}

function save(chats: Chat[]) {
  memory = chats
  listeners.forEach((l) => l())
  try {
    localStorage.setItem(KEY, JSON.stringify(chats))
  } catch {
    /* storage full or blocked: the chat still lives in memory for this visit */
  }
}

const titleOf = (q: string) => {
  const t = q.replace(/\s+/g, ' ').trim()
  return t.length > 56 ? `${t.slice(0, 53).trimEnd()}…` : t
}

export const chats = {
  get: (id: string) => load().find((c) => c.id === id) ?? null,
  newId: () => Math.random().toString(36).slice(2, 9),
  /** Create or update a chat with its finished turns (streaming turns are not stored). */
  put(id: string, turns: Turn[]) {
    const done = turns.filter((t) => t.status !== 'streaming')
    if (!done.length) return
    const prev = load().find((c) => c.id === id)
    const chat: Chat = { id, title: prev?.title ?? titleOf(done[0].question), createdAt: prev?.createdAt ?? Date.now(), updatedAt: Date.now(), turns: done }
    save([chat, ...load().filter((c) => c.id !== id)].slice(0, MAX))
  },
  remove: (id: string) => save(load().filter((c) => c.id !== id)),
  restore: (chat: Chat) => save([...load().filter((c) => c.id !== chat.id), chat].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX)),
  rename: (id: string, title: string) => save(load().map((c) => (c.id === id ? { ...c, title: title.trim() || c.title } : c))),
}

export function useChats(): Chat[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    load,
  )
}
