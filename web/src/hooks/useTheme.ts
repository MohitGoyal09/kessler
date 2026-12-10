import { useSyncExternalStore } from 'react'

const read = () => document.documentElement.dataset.theme === 'dark'
const listeners = new Set<() => void>()

function setDark(dark: boolean) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  try {
    localStorage.setItem('hindsight-theme', dark ? 'dark' : 'light')
  } catch {
    /* storage can be blocked; the theme still applies for this visit */
  }
  listeners.forEach((l) => l())
}

/** One theme for the whole app: every toggle (header, ⌘K) reads and writes the same value. Light by default. */
export function useTheme() {
  const dark = useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), read, read)
  return [dark, setDark] as const
}
