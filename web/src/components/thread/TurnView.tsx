import { Check, Copy, FileDown, Printer } from 'lucide-react'
import { useState } from 'react'
import { download } from '../../lib/memo'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Answer } from './Answer'
import { Trace } from './Trace'
import type { Turn } from './types'

function Action({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={onClick} aria-label={label} className="press grid size-10 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  )
}

const turnMarkdown = (t: Turn) =>
  [`# ${t.question}`, '', t.answer.trim(), '', '---', "Hindsight, from NASA's public Lessons Learned Information System (llis.nasa.gov)."].join('\n')

export function TurnView({ turn, onCite }: { turn: Turn; onCite: (lesson: string) => void }) {
  const [copied, setCopied] = useState(false)
  const done = turn.status !== 'streaming'
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(turnMarkdown(turn))
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <article className="turn mb-10">
      <div className="mb-5 flex justify-end">
        <p className="max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-[15px] whitespace-pre-wrap text-foreground">{turn.question}</p>
      </div>
      <Trace steps={turn.steps} done={done} />
      {turn.answer ? (
        <Answer text={turn.answer} onCite={onCite} />
      ) : (
        turn.status === 'streaming' && !turn.steps.length && <p className="pulse-text text-[14px]">Reading the question</p>
      )}
      {turn.status === 'error' && (
        <p role="alert" className="mt-2 rounded-lg bg-risk-soft px-3 py-2 text-[13px] text-risk">
          {turn.error}
        </p>
      )}
      {done && turn.answer && (
        <div className="no-print mt-2 flex items-center gap-0.5">
          <Action label={copied ? 'Copied' : 'Copy as Markdown'} onClick={copy}>
            {copied ? <Check className="size-4 text-ok" /> : <Copy className="size-4" strokeWidth={1.75} />}
          </Action>
          <Action label="Download (.md)" onClick={() => download(`hindsight-${turn.askedAt.toISOString().slice(0, 10)}.md`, turnMarkdown(turn))}>
            <FileDown className="size-4" strokeWidth={1.75} />
          </Action>
          <Action label="Print or save as PDF" onClick={() => window.print()}>
            <Printer className="size-4" strokeWidth={1.75} />
          </Action>
        </div>
      )}
    </article>
  )
}
