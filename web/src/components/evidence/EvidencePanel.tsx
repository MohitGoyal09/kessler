import * as Tabs from '@radix-ui/react-tabs'
import { Braces, ListTree, Network } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import type { Graph, Query } from '../../lib/api'
import { cn, consequenceLabel, consequenceTone, shorten } from '../../lib/utils'
import { Dot } from '../ui'
import { CypherList } from './CypherList'
import { GraphView } from './GraphView'

export interface Evidence {
  title: string | null
  graph: Graph | null
  queries: Query[]
}

interface Props {
  evidence: Evidence
  onOpenLesson: (number: string) => void
}

const TABS = [
  { value: 'graph', label: 'Graph', icon: Network },
  { value: 'lessons', label: 'Lessons', icon: ListTree },
  { value: 'cypher', label: 'Cypher', icon: Braces },
] as const

/** Right-hand panel: the sub-graph behind the current answer, as a graph, a list of lessons, or the raw Cypher. */
export function EvidencePanel({ evidence, onOpenLesson }: Props) {
  const [tab, setTab] = useState<string>('graph')
  const lessons = (evidence.graph?.nodes ?? []).filter((n) => n.type === 'Lesson').sort((a, b) => (a.year ?? 0) - (b.year ?? 0))
  return (
    <section aria-label="Evidence" className="flex h-full min-h-0 flex-col bg-paper">
      {evidence.title && (
        <div className="border-b border-rule px-5 py-3">
          <div className="text-[11px] font-medium tracking-[0.08em] text-faint uppercase">Evidence</div>
          <div className="swap-in truncate text-[14px] font-medium text-ink" key={evidence.title}>
            {evidence.title}
          </div>
        </div>
      )}
      <Tabs.Root value={tab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <Tabs.List className="flex items-center gap-1 border-b border-rule px-4" aria-label="Evidence views">
          {TABS.map(({ value, label, icon: Icon }) => (
            <Tabs.Trigger
              key={value}
              value={value}
              className={cn('press relative inline-flex h-10 items-center gap-1.5 px-2.5 text-[13px] font-medium', tab === value ? 'text-ink' : 'text-muted hover:text-ink')}
            >
              <Icon className="size-3.5" strokeWidth={1.75} />
              {label}
              {value === 'lessons' && lessons.length > 0 && <span className="text-faint tabular-nums">{lessons.length}</span>}
              {value === 'cypher' && evidence.queries.length > 0 && <span className="text-faint tabular-nums">{evidence.queries.length}</span>}
              {tab === value && (
                <motion.span layoutId="evidence-tab" className="absolute inset-x-1 -bottom-px h-0.5 rounded-full bg-ink" transition={{ type: 'spring', duration: 0.3, bounce: 0 }} />
              )}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="graph" className="relative min-h-0 flex-1 outline-none">
          {evidence.graph?.nodes.length ? (
            <GraphView graph={evidence.graph} onSelect={(id) => id.startsWith('L') && onOpenLesson(id.slice(1))} />
          ) : (
            <div className="grid h-full place-items-center px-8 text-center text-[13px] text-muted">The lessons behind the answer appear here as a graph.</div>
          )}
        </Tabs.Content>
        <Tabs.Content value="lessons" className="min-h-0 flex-1 overflow-y-auto outline-none">
          <ul className="divide-y divide-rule">
            {lessons.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => onOpenLesson(n.number ?? n.id.slice(1))} className="press w-full px-5 py-3 text-left hover:bg-paper-2">
                  <div className="flex items-center gap-2 font-mono text-[11.5px] text-muted tabular-nums">
                    <span className="text-ink-2">LLIS-{n.number}</span> {n.center} {n.year}
                    {n.consequence && (
                      <span className="ml-auto inline-flex items-center gap-1 font-sans">
                        <Dot tone={consequenceTone(n.consequence)} /> {consequenceLabel(n.consequence)}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-serif text-[15px] leading-snug text-ink">{shorten(n.label, 140)}</div>
                </button>
              </li>
            ))}
          </ul>
        </Tabs.Content>
        <Tabs.Content value="cypher" className="min-h-0 flex-1 outline-none">
          <CypherList queries={evidence.queries} />
        </Tabs.Content>
      </Tabs.Root>
    </section>
  )
}
