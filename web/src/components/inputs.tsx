import { ArrowUp, CalendarClock, FileUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '../lib/utils'
import { Button, Spinner } from './ui'

/** Auto-growing question box. Enter sends, Shift+Enter adds a line. */
export function Composer({ onSend, busy, placeholder, autoFocus }: { onSend: (q: string) => void; busy: boolean; placeholder: string; autoFocus?: boolean }) {
  const [value, setValue] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`
  }, [value])
  const send = () => {
    const q = value.trim()
    if (!q || busy) return
    onSend(q)
    setValue('')
  }
  return (
    <div className="flex items-end gap-2 rounded-2xl border border-rule bg-surface p-2 pl-4 shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-rule-strong focus-within:shadow-lift focus-within:ring-2 focus-within:ring-focus/15">
      <textarea
        ref={ref}
        rows={1}
        value={value}
        autoFocus={autoFocus}
        aria-label="Question"
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            send()
          }
        }}
        className="min-h-9 flex-1 resize-none bg-transparent py-2 text-[15px] text-ink outline-none focus-visible:outline-none placeholder:text-faint"
      />
      <Button variant="primary" className="size-9 shrink-0 rounded-xl px-0" onClick={send} disabled={!value.trim() || busy} aria-label="Ask">
        {busy ? <Spinner /> : <ArrowUp className="size-4" />}
      </Button>
    </div>
  )
}

export interface SamplePlan {
  label: string
  plan: string
  asOf?: string
  note: string
}

export const SAMPLE_PLANS: SamplePlan[] = [
  {
    label: 'CubeSat',
    note: 'A university smallsat',
    plan: 'CubeSat mission plan: a 6U spacecraft with a lithium-ion battery pack, deployable solar arrays released by a burn-wire mechanism, and a reaction wheel for attitude control. Flight software is uploaded late in integration. Thermal vacuum testing is planned in the university chamber, then the spacecraft ships to the launch site where it is integrated into the deployer. The ground station uses a commercial S-band transceiver.',
  },
  {
    label: 'Lander battery test',
    note: 'Crewed lander, new supplier',
    plan: 'Ground test campaign for the lithium-ion battery modules of a crewed lunar lander. Cells come from a new commercial supplier. Modules are assembled at the vendor, shipped for thermal cycling and vibration testing, then installed in the vehicle, with flight connectors and harnesses mated by technicians at the launch site. Battery management firmware is updated after integration.',
  },
  {
    label: 'Propellant loading',
    note: 'Methane/LOX stage on the pad',
    plan: 'Launch pad propellant loading rehearsal for a new methane and liquid oxygen upper stage. Ground support equipment includes new vent valves, quick disconnects and a pressure regulator panel. Loading procedures are adapted from the previous vehicle, and the countdown sequence software is reused with updated parameters. Night shift crews will run the tanking test.',
  },
  {
    label: 'Mars orbiter, as of 1998',
    note: 'Time travel: only lessons before Dec 1998',
    asOf: '1998-12-01',
    plan: 'Mars orbiter navigation operations: after launch the spacecraft cruises to Mars, with trajectory correction maneuvers planned by the navigation team from small-forces data. Angular momentum desaturation thruster firings are modelled from data files produced by the spacecraft contractor ground software and delivered to the navigation team. Orbit insertion is followed by aerobraking.',
  },
]

/** Paste a plan or upload a file, optionally "as of" a date; both go to the pre-mortem. */
export function PlanInput({ onText, onFile, busy, initial }: { onText: (t: string, asOf: string | null) => void; onFile: (f: File, asOf: string | null) => void; busy: boolean; initial?: string }) {
  const [text, setText] = useState(initial ?? '')
  const [asOf, setAsOf] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  return (
    <div className="rounded-2xl border border-rule bg-surface shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-rule-strong focus-within:shadow-lift focus-within:ring-2 focus-within:ring-focus/15">
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={6}
        aria-label="Plan text"
        placeholder="Paste a mission plan, design review, test or operations procedure. Hindsight finds what NASA already learned the hard way."
        className="block w-full resize-none rounded-t-2xl bg-transparent px-4 pt-3.5 text-[15px] leading-relaxed text-ink outline-none focus-visible:outline-none placeholder:text-faint"
      />
      <div className="flex flex-wrap items-center gap-1.5 px-2.5 pb-2">
        {SAMPLE_PLANS.map((s) => (
          <button
            key={s.label}
            type="button"
            title={s.note}
            disabled={busy}
            onClick={() => (setText(s.plan), setAsOf(s.asOf ?? ''))}
            className="press rounded-full border border-rule px-2.5 py-1 text-[12px] text-muted hover:border-rule-strong hover:text-ink"
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-rule px-2.5 py-2">
        <input ref={fileRef} type="file" accept=".docx,.pdf,.txt,.md" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0], asOf || null)} />
        <Button size="sm" variant="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>
          <FileUp className="size-3.5" /> Upload .docx, .pdf or .txt
        </Button>
        <label className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] text-muted', asOf && 'bg-warn-soft text-warn')}>
          <CalendarClock className="size-3.5" />
          <span>As of</span>
          <input
            type="date"
            value={asOf}
            min="1960-01-01"
            onChange={(e) => setAsOf(e.target.value)}
            aria-label="Only use lessons written before this date"
            className="bg-transparent font-mono text-[12.5px] text-ink-2 outline-none"
          />
        </label>
        <Button size="sm" variant="primary" className="ml-auto" onClick={() => text.trim() && onText(text, asOf || null)} disabled={text.trim().length < 40 || busy}>
          {busy && <Spinner />} Run pre-mortem
        </Button>
      </div>
    </div>
  )
}
