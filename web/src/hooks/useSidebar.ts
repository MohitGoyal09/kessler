import { useSyncExternalStore } from 'react'

const KEY = 'hindsight-sidebar'
const listeners = new Set<() => void>()
let collapsed = (() => {
  try {
    return localStorage.getItem(KEY) === 'collapsed'
  } catch {
    return false
  }
})()

function set(v: boolean) {
  collapsed = v
  try {
    localStorage.setItem(KEY, v ? 'collapsed' : 'expanded')
  } catch {
    /* storage blocked: the choice still applies for this visit */
  }
  listeners.forEach((l) => l())
}

/** Sidebar collapsed or not, shared app-wide and remembered. */
export function useSidebar() {
  const value = useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), () => collapsed, () => collapsed)
  return [value, set] as const
}
