import { ArrowUp, CalendarClock, FileText, Paperclip, Square, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Spinner } from '@/components/primitives'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

const ACCEPT = '.docx,.pdf,.txt,.md'
const MIN_CHARS = 40
const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0)
const fmtDate = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

/** Grow a textarea with its content, between min and max height. */
function useAutoGrow(value: string, min: number, max: number) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = '0px'
    el.style.height = `${Math.min(Math.max(el.scrollHeight, min), max)}px`
  }, [value, min, max])
  return ref
}

/** Chat composer (compact): Enter sends, Shift+Enter adds a line; the send button becomes Stop while answering. */
export function Composer({ onSend, onStop, busy, disabled, placeholder }: { onSend: (q: string) => void; onStop?: () => void; busy: boolean; disabled?: boolean; placeholder: string }) {
  const [value, setValue] = useState('')
  const ref = useAutoGrow(value, 24, 200)
  const send = () => {
    const q = value.trim()
    if (!q || busy || disabled) return
    onSend(q)
    setValue('')
  }
  return (
    <div className="flex items-end gap-2 rounded-2xl border border-input bg-background p-2 pl-4 transition-[border-color,box-shadow] duration-150 focus-within:border-foreground/30 focus-within:ring-3 focus-within:ring-foreground/5">
      <label htmlFor="ask" className="sr-only">
        Question
      </label>
      <textarea
        id="ask"
        ref={ref}
        rows={1}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            send()
          } else if (e.key === 'Escape' && busy) onStop?.()
        }}
        className="min-h-6 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:outline-none disabled:opacity-60"
      />
      {busy && onStop ? (
        <Button size="icon" variant="outline" className="size-9 shrink-0 rounded-xl" onClick={onStop} aria-label="Stop answering">
          <Square className="size-3.5 fill-current" />
        </Button>
      ) : (
        <Button size="icon" className="size-9 shrink-0 rounded-xl" onClick={send} disabled={!value.trim() || busy || disabled} aria-label="Send">
          {busy ? <Spinner /> : <ArrowUp className="size-4" />}
        </Button>
      )}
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

interface PlanComposerProps {
  onRun: (input: string | File, asOf: string | null) => void
  busy: boolean
  initial?: string
}

/** The plan composer (pattern: Claude / GitHub Copilot / Contra composers on Mobbin): one box, the textarea on top, a toolbar
 *  inside it (attach, "as of" date, word count, Run with ⌘↵), attachments as chips, drag and drop, sample plans below. */
export function PlanComposer({ onRun, busy, initial }: PlanComposerProps) {
  const [text, setText] = useState(initial ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [asOf, setAsOf] = useState('')
  const [dateOpen, setDateOpen] = useState(false)
  const [drag, setDrag] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const areaRef = useAutoGrow(text, 120, 320)
  const ready = !busy && (!!file || text.trim().length >= MIN_CHARS)
  const run = () => ready && onRun(file ?? text, asOf || null)
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      run()
    }
  }
  const pick = (f?: File | null) => f && setFile(f)

  return (
    <div className="space-y-5">
      <div
        className={cn('relative rounded-2xl border border-input bg-background transition-[border-color,box-shadow] duration-150 focus-within:border-foreground/30 focus-within:ring-3 focus-within:ring-foreground/5', drag && 'border-foreground/40')}
        onDragOver={(e) => (e.preventDefault(), setDrag(true))}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          pick(e.dataTransfer.files?.[0])
        }}
      >
        {drag && (
          <div className="pointer-events-none absolute inset-2 z-10 grid place-items-center rounded-xl border border-dashed border-foreground/40 bg-background/90 text-[14px] font-medium">Drop a .docx, .pdf or .txt plan</div>
        )}
        <label htmlFor="plan" className="sr-only">
          Plan text
        </label>
        <textarea
          id="plan"
          ref={areaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          disabled={busy}
          placeholder={file ? 'Add notes about the plan (optional)…' : 'Paste your mission plan, design review or test procedure, or describe it…'}
          className="block w-full resize-none bg-transparent px-[18px] pt-4 pb-2 text-[15px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:outline-none"
        />
        {file && (
          <div className="flex flex-wrap gap-2 px-3 pt-1">
            <span className="inline-flex h-7 max-w-full items-center gap-1.5 rounded-lg border border-border pr-1 pl-2 text-[13px]">
              <FileText className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="max-w-[200px] truncate">{file.name}</span>
              <span className="font-mono text-[11.5px] text-muted-foreground">{Math.max(1, Math.round(file.size / 1024))} KB</span>
              <button type="button" onClick={() => setFile(null)} className="grid size-5 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground" aria-label={`Remove ${file.name}`}>
                <X className="size-3.5" />
              </button>
            </span>
          </div>
        )}
        <div className="flex items-center gap-1.5 px-2 pt-2 pb-2">
          <input ref={fileRef} type="file" accept={ACCEPT} hidden onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
          <Button variant="ghost" size="icon" className="size-8 rounded-lg text-muted-foreground" onClick={() => fileRef.current?.click()} disabled={busy} aria-label="Attach .docx, .pdf or .txt" title="Attach .docx, .pdf or .txt">
            <Paperclip className="size-4" />
          </Button>
          <Popover open={dateOpen} onOpenChange={setDateOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                disabled={busy}
                className={cn('press inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12.5px]', asOf ? 'border-foreground/40 text-foreground' : 'border-border text-muted-foreground hover:text-foreground')}
              >
                <CalendarClock className="size-3.5" />
                {asOf ? `As of ${fmtDate(asOf)}` : 'All lessons'}
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 p-4">
              <p className="text-[13.5px] font-medium">Check the plan as of a date</p>
              <p className="mt-1 text-[12.5px] text-muted-foreground">Only lessons written before this date are used, to see what the record said at the time.</p>
              <input type="date" value={asOf} min="1960-01-01" onChange={(e) => setAsOf(e.target.value)} aria-label="As of date" className="mt-3 h-9 w-full rounded-lg border border-input bg-background px-2.5 font-mono text-[13px]" />
              <div className="mt-3 flex justify-between">
                <Button variant="ghost" size="sm" onClick={() => (setAsOf(''), setDateOpen(false))}>
                  Use all lessons
                </Button>
                <Button size="sm" onClick={() => setDateOpen(false)}>
                  Done
                </Button>
              </div>
            </PopoverContent>
          </Popover>
          <span className="ml-auto hidden font-mono text-[11.5px] text-muted-foreground tabular-nums sm:inline">{file ? 'file attached' : `${words(text)} words`}</span>
          <Button className="h-8 gap-2 rounded-lg px-3" onClick={run} disabled={!ready}>
            {busy && <Spinner />} Run pre-mortem <Kbd className="hidden bg-transparent px-0 text-primary-foreground/60 sm:inline-flex">⌘↵</Kbd>
          </Button>
        </div>
      </div>
      <div>
        <div className="mb-2 font-mono text-[12px] text-muted-foreground">Try a sample plan</div>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PLANS.map((s) => (
            <button
              key={s.label}
              type="button"
              title={s.note}
              disabled={busy}
              onClick={() => (setText(s.plan), setFile(null), setAsOf(s.asOf ?? ''), areaRef.current?.focus())}
              className="press h-8 rounded-full border border-border px-3 text-[13px] text-fg-2 hover:border-border-strong hover:text-foreground disabled:opacity-50"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
