import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))

export type Tone = 'risk' | 'recur' | 'ok' | 'link' | 'neutral'

export const toneText: Record<Tone, string> = {
  risk: 'text-risk',
  recur: 'text-recur',
  ok: 'text-ok',
  link: 'text-link',
  neutral: 'text-muted-foreground',
}

export const toneSoft: Record<Tone, string> = {
  risk: 'bg-risk-soft text-risk',
  recur: 'bg-recur-soft text-recur',
  ok: 'bg-ok-soft text-ok',
  link: 'bg-link-soft text-link',
  neutral: 'bg-muted text-muted-foreground',
}

export const toneVar: Record<Tone, string> = {
  risk: 'var(--risk)',
  recur: 'var(--recur)',
  ok: 'var(--ok)',
  link: 'var(--link)',
  neutral: 'var(--faint)',
}

export const SEVERE = ['Injury or fatality', 'Loss of mission or vehicle']

export function consequenceTone(c?: string | null): Tone {
  if (!c) return 'neutral'
  if (SEVERE.includes(c)) return 'risk'
  if (c.startsWith('Mission or test') || c.startsWith('Hardware')) return 'recur'
  return 'neutral'
}

/** Plain short label for a consequence. */
export const consequenceLabel = (c?: string | null) =>
  ({
    'Injury or fatality': 'Injury',
    'Loss of mission or vehicle': 'Mission lost',
    'Mission or test degraded': 'Degraded',
    'Hardware damage, cost or schedule impact': 'Damage or cost',
    'Close call, no damage': 'Close call',
    'No event (guidance only)': 'Guidance',
  })[c ?? ''] ?? ''

export const CENTER_NAMES: Record<string, string> = {
  AFRC: 'Armstrong', ARC: 'Ames', GRC: 'Glenn', GSFC: 'Goddard', HQ: 'Headquarters', JPL: 'JPL', JSC: 'Johnson',
  KSC: 'Kennedy', LARC: 'Langley', MSFC: 'Marshall', SSC: 'Stennis', WSTF: 'White Sands', NESC: 'NESC', IVV: 'IV&V',
}

export const shorten = (s?: string | null, max = 80) => {
  const n = (s || '').replace(/\s+/g, ' ').trim()
  return n.length > max ? n.slice(0, max - 1).trimEnd() + '…' : n
}

export const fmtInt = (n?: number) => (n ?? 0).toLocaleString('en-US')

/** Lesson citations as the agent writes them: LLIS-641 or LLIS 641. */
export const LLIS_RE = /\bLLIS[- ]?(\d{2,6})\b/g

export const yearSpan = (a?: number, b?: number) => (!a ? '' : a === b || !b ? `${a}` : `${a}–${b}`)

export const toolLabel: Record<string, string> = {
  premortem: 'Ran a pre-mortem on the plan',
  search_lessons: 'Searched the lessons',
  get_lesson: 'Read a lesson',
  find_silos: 'Looked for silos across centres',
  find_recurrences: 'Looked for problems that came back',
  component_profile: 'Profiled a component',
  mission_profile: 'Profiled a mission',
  connection_path: 'Traced how two things connect',
  run_cypher: 'Ran a custom graph query',
}
