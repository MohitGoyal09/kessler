import * as Dialog from '@radix-ui/react-dialog'
import { ArrowUpRight, Link2Off, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api, type LessonDetail } from '../../lib/api'
import { CENTER_NAMES, consequenceLabel, consequenceTone, shorten } from '../../lib/utils'
import { Dot, Kicker, Spinner, ToneBadge } from '../ui'

interface Props {
  number: string | null
  onClose: () => void
  onOpen: (number: string) => void
}

const TAG_LABEL: Record<string, string> = {
  INVOLVES: 'Components',
  FAILED_BY: 'Failure modes',
  AFFECTS: 'Subsystems',
  DURING: 'Phase',
  CAUSED_BY: 'Cause',
  ABOUT: 'Missions',
}

/** Side sheet for one lesson: what happened, the lesson, the fix, whether the fix was verified, and its kin at other centres. */
export function LessonSheet({ number, onClose, onOpen }: Props) {
  const [data, setData] = useState<LessonDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!number) return
    let live = true
    setData(null)
    setError(null)
    api
      .lesson(number)
      .then((r) => live && setData(r))
      .catch((e: unknown) => live && setError(e instanceof Error ? e.message : 'Could not load the lesson'))
    return () => {
      live = false
    }
  }, [number])

  const l = data?.lesson
  const section = (title: string, text?: string) =>
    text ? (
      <section className="mt-5">
        <Kicker className="mb-1.5">{title}</Kicker>
        <p className="font-serif text-[15px] leading-relaxed text-ink-2">{shorten(text, 1400)}</p>
      </section>
    ) : null

  return (
    <Dialog.Root open={!!number} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/10 data-[state=open]:animate-[fade-in_200ms_ease-out]" />
        <Dialog.Content className="fixed inset-y-2 right-2 z-50 flex w-[min(520px,calc(100vw-16px))] flex-col overflow-hidden rounded-2xl border border-rule bg-surface shadow-lift data-[state=open]:animate-[sheet-in_300ms_var(--ease-out)]">
          <div className="flex items-start gap-3 border-b border-rule px-5 py-4">
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[12px] text-muted tabular-nums">
                LLIS-{number} {l && `· ${CENTER_NAMES[l.center] ?? l.center} · ${l.date ?? l.year}`}
              </div>
              <Dialog.Title className="mt-0.5 font-serif text-[19px] leading-snug text-ink">{l?.title ?? 'Lesson'}</Dialog.Title>
              <Dialog.Description className="sr-only">Full text and graph context of one NASA lesson</Dialog.Description>
            </div>
            <Dialog.Close className="press rounded-md p-1.5 text-muted hover:bg-paper-2 hover:text-ink" aria-label="Close">
              <X className="size-4" />
            </Dialog.Close>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pt-3 pb-6">
            {!data && !error && (
              <div className="flex items-center gap-2 text-[13px] text-muted">
                <Spinner /> Loading
              </div>
            )}
            {error && <p className="text-[13px] text-danger">{error}</p>}
            {l && (
              <>
                <div className="flex flex-wrap items-center gap-1.5">
                  {l.consequence && <ToneBadge tone={consequenceTone(l.consequence)}>{consequenceLabel(l.consequence)}</ToneBadge>}
                  {l.event_type && <ToneBadge tone="neutral">{l.event_type}</ToneBadge>}
                  <ToneBadge tone={l.recurrence_control ? 'ok' : 'warn'}>{l.recurrence_control ? 'Fix verified' : 'No evidence the fix worked'}</ToneBadge>
                  {l.url && (
                    <a href={l.url} target="_blank" rel="noreferrer" className="ml-auto inline-flex items-center gap-1 text-[12.5px] text-muted hover:text-ink">
                      llis.nasa.gov <ArrowUpRight className="size-3.5" />
                    </a>
                  )}
                </div>
                {l.repeat_of_earlier && l.repeat_quote && (
                  <blockquote className="mt-4 rounded-lg bg-warn-soft px-3 py-2 text-[13px] text-warn">This record says it happened before: “{l.repeat_quote}”</blockquote>
                )}
                {section('What happened', l.driving_event || l.abstract)}
                {section('Lesson', l.lesson)}
                {section('Recommendation', l.recommendation)}
                {l.recurrence_control && section('Evidence the fix worked', l.evidence)}
                <section className="mt-5">
                  <Kicker className="mb-1.5">In the graph</Kicker>
                  <dl className="space-y-1.5 text-[13px]">
                    {Object.entries(TAG_LABEL).map(([rel, label]) =>
                      data.tags[rel]?.length ? (
                        <div key={rel} className="flex gap-3">
                          <dt className="w-28 shrink-0 text-muted">{label}</dt>
                          <dd className="text-ink-2">{data.tags[rel].join(', ')}</dd>
                        </div>
                      ) : null,
                    )}
                  </dl>
                </section>
                {data.related.length > 0 && (
                  <section className="mt-5">
                    <Kicker className="mb-1.5">Same component and failure mode, elsewhere</Kicker>
                    <ul className="space-y-2.5">
                      {data.related.map((r) => (
                        <li key={r.number}>
                          <button type="button" onClick={() => onOpen(r.number)} className="press w-full rounded-lg px-2 py-1.5 text-left hover:bg-paper-2">
                            <div className="flex items-center gap-2 font-mono text-[11.5px] text-muted tabular-nums">
                              <span className="text-ink-2">LLIS-{r.number}</span> {r.center} {r.year}
                              <Dot tone={consequenceTone(r.consequence)} />
                              {!r.linked && r.center !== l.center && (
                                <span className="ml-auto inline-flex items-center gap-1 font-sans text-warn">
                                  <Link2Off className="size-3" /> not linked
                                </span>
                              )}
                            </div>
                            <div className="font-serif text-[14.5px] leading-snug text-ink">{shorten(r.title, 110)}</div>
                            <div className="text-[12px] text-muted">{[...r.components, ...r.failures].join(' · ')}</div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
