import { ArrowUp, CalendarClock, FileUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Spinner } from '@/components/primitives'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

/** Auto-growing question box. Enter sends, Shift+Enter adds a line. */
export function Composer({ onSend, busy, placeholder }: { onSend: (q: string) => void; busy: boolean; placeholder: string }) {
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
    <div className="flex items-end gap-2 rounded-xl border border-input bg-card p-2 pl-4 shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
      <textarea
        ref={ref}
        rows={1}
        value={value}
        aria-label="Question"
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            send()
          }
        }}
        className="min-h-10 min-w-0 flex-1 resize-none bg-transparent py-2 text-[15px] outline-none placeholder:text-faint focus-visible:outline-none"
      />
      <Button size="icon" className="size-10 shrink-0 rounded-lg" onClick={send} disabled={!value.trim() || busy} aria-label="Ask">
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

/** The one primary input: paste a plan or upload a file, optionally "as of" a date. */
export function PlanInput({ onText, onFile, busy, initial }: { onText: (t: string, asOf: string | null) => void; onFile: (f: File, asOf: string | null) => void; busy: boolean; initial?: string }) {
  const [text, setText] = useState(initial ?? '')
  const [asOf, setAsOf] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const ready = text.trim().length >= 40
  return (
    <div className="overflow-hidden rounded-xl border border-input bg-card shadow-card transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
      <label htmlFor="plan" className="sr-only">
        Plan text
      </label>
      <textarea
        id="plan"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={7}
        placeholder="Describe what you will build, test or operate: the hardware, the software, the activity and the phase."
        className="block w-full resize-y bg-transparent px-4 pt-4 pb-2 text-[15.5px] leading-relaxed outline-none placeholder:text-faint focus-visible:outline-none"
      />
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
        <span className="text-[13px] text-muted-foreground">Try:</span>
        {SAMPLE_PLANS.map((s) => (
          <button
            key={s.label}
            type="button"
            title={s.note}
            disabled={busy}
            onClick={() => (setText(s.plan), setAsOf(s.asOf ?? ''))}
            className="press h-8 rounded-md bg-muted px-2.5 text-[13px] text-foreground hover:bg-accent disabled:opacity-50"
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-border bg-muted/40 px-3 py-2.5">
        <input ref={fileRef} type="file" accept=".docx,.pdf,.txt,.md" hidden onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0], asOf || null)} />
        <Button variant="ghost" className="h-10" onClick={() => fileRef.current?.click()} disabled={busy}>
          <FileUp className="size-4" /> Upload .docx, .pdf or .txt
        </Button>
        <label className={cn('inline-flex h-10 items-center gap-2 rounded-md px-3 text-[13.5px]', asOf ? 'bg-recur-soft text-recur' : 'text-muted-foreground')}>
          <CalendarClock className="size-4 shrink-0" />
          As of
          <input
            type="date"
            value={asOf}
            min="1960-01-01"
            onChange={(e) => setAsOf(e.target.value)}
            aria-label="Only use lessons written before this date"
            className="bg-transparent font-mono text-[13px] text-foreground outline-none"
          />
        </label>
        <Button className="ml-auto h-10 px-4" onClick={() => ready && onText(text, asOf || null)} disabled={!ready || busy}>
          {busy && <Spinner />} Run pre-mortem
        </Button>
      </div>
    </div>
  )
}
