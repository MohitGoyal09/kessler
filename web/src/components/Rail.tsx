import { ClipboardList, History, Info, Link2Off, MessageSquareText, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '../lib/utils'
import { Tip } from './ui'

export type Mode = 'premortem' | 'silos' | 'recurrences' | 'ask'

const ITEMS: { mode: Mode; label: string; icon: typeof ClipboardList }[] = [
  { mode: 'premortem', label: 'Pre-mortem a plan', icon: ClipboardList },
  { mode: 'silos', label: 'Silos across centres', icon: Link2Off },
  { mode: 'recurrences', label: 'Problems that came back', icon: History },
  { mode: 'ask', label: 'Ask the lessons', icon: MessageSquareText },
]

function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    try {
      localStorage.setItem('hindsight-theme', dark ? 'dark' : 'light')
    } catch {
      /* storage can be blocked; the theme still applies for this visit */
    }
  }, [dark])
  return [dark, setDark] as const
}

interface Props {
  mode: Mode | null
  onMode: (m: Mode) => void
  onHome: () => void
  onAbout: () => void
}

export function Rail({ mode, onMode, onHome, onAbout }: Props) {
  const [dark, setDark] = useTheme()
  const btn = 'press grid size-10 place-items-center rounded-xl text-muted hover:bg-paper-2 hover:text-ink'
  return (
    <nav aria-label="Main" className="no-print flex h-full flex-col items-center gap-1 border-r border-rule bg-paper py-3">
      <Tip label="Hindsight: start over">
        <button type="button" onClick={onHome} className="press relative mb-3 grid size-10 place-items-center rounded-xl bg-ink text-paper" aria-label="Start over">
          <span className="text-[17px] leading-none font-semibold tracking-tight">H</span>
          <span aria-hidden className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-signal" />
        </button>
      </Tip>
      {ITEMS.map(({ mode: m, label, icon: Icon }) => (
        <Tip key={m} label={label}>
          <button type="button" aria-label={label} aria-current={mode === m} onClick={() => onMode(m)} className={cn(btn, mode === m && 'bg-surface text-ink shadow-card')}>
            <Icon className="size-[18px]" strokeWidth={1.75} />
          </button>
        </Tip>
      ))}
      <div className="mt-auto flex flex-col items-center gap-1">
        <Tip label={dark ? 'Light theme' : 'Dark theme'}>
          <button type="button" aria-label="Toggle theme" onClick={() => setDark(!dark)} className={btn}>
            {dark ? <Sun className="size-[18px]" strokeWidth={1.75} /> : <Moon className="size-[18px]" strokeWidth={1.75} />}
          </button>
        </Tip>
        <Tip label="About the data">
          <button type="button" aria-label="About the data" onClick={onAbout} className={btn}>
            <Info className="size-[18px]" strokeWidth={1.75} />
          </button>
        </Tip>
      </div>
    </nav>
  )
}
