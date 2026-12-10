import { CalendarClock, ChevronRight, Plus } from 'lucide-react'
import { Probe } from '@/components/Probe'
import { RunMenu } from '@/components/RunMenu'
import { Chip, type Section } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { go, href } from '@/lib/router'
import { ago, useRuns } from '@/lib/runs'
import { SEVERE } from '@/lib/utils'
import { Empty, Frame } from './common'

export function RunsPage({ section, onSearch }: { section: Section; onSearch: () => void }) {
  const all = useRuns()
  const newButton = (
    <Button size="sm" className="h-9 gap-1.5" onClick={() => go('/new')}>
      <Plus className="size-4" /> New pre-mortem
    </Button>
  )
  if (!all.length)
    return (
      <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Runs' }]}>
        <main className="flex flex-1 overflow-y-auto">
          <Empty icon={<Probe size={72} />} title="No pre-mortems yet" action={newButton}>
            Paste a mission plan, test procedure or design review. Hindsight checks it against 2,117 NASA lessons and keeps the run here, in this browser.
          </Empty>
        </main>
      </Frame>
    )
  return (
    <Frame section={section} onSearch={onSearch} crumbs={[{ label: 'Runs' }]} actions={newButton}>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-8">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.015em]">Runs</h1>
              <p className="mt-1 text-[14px] text-muted-foreground">
                {all.length} pre-mortem{all.length > 1 ? 's' : ''}, kept in this browser.
              </p>
            </div>
          </div>
          <ul className="mt-6 divide-y divide-border rounded-xl border border-border">
            {all.map((r) => {
              const top = r.result.risks[0]
              const silos = r.result.risks.filter((k) => k.silo).length
              const back = r.result.risks.filter((k) => k.recurrence).length
              const lost = new Set(r.result.risks.flatMap((k) => k.lessons.filter((l) => l.consequence && SEVERE.includes(l.consequence)).map((l) => l.number))).size
              return (
                <li key={r.id} className="group relative flex items-center gap-4 px-4 py-4 hover:bg-accent/60">
                  <a href={href(`/runs/${r.id}`)} className="absolute inset-0" aria-label={`Open ${r.title}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-medium">{r.title}</span>
                      {r.asOf && (
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11.5px] text-muted-foreground">
                          <CalendarClock className="size-3.5" /> as of {r.asOf}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[13.5px] text-muted-foreground">
                      {top ? (
                        <>
                          Biggest exposure: <span className="text-fg-2">{top.failure_mode}</span> · {r.result.risks.length} risks · {r.result.n_matched ?? 0} lessons matched
                        </>
                      ) : (
                        'No matching lessons'
                      )}
                    </p>
                  </div>
                  <div className="relative hidden shrink-0 items-center gap-1.5 md:flex">
                    {lost > 0 && <Chip tone="loss">{lost} mission{lost > 1 ? 's' : ''} lost</Chip>}
                    {silos > 0 && <Chip tone="silo">{silos} silo{silos > 1 ? 's' : ''}</Chip>}
                    {back > 0 && <Chip tone="back">{back} came back</Chip>}
                  </div>
                  <span className="w-12 shrink-0 text-right font-mono text-[12px] text-muted-foreground">{ago(r.createdAt)}</span>
                  <div className="relative shrink-0">
                    <RunMenu run={r} />
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </li>
              )
            })}
          </ul>
        </div>
      </main>
    </Frame>
  )
}
