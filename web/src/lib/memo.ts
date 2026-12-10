import type { Premortem } from './api'
import { CENTER_NAMES, yearSpan } from './utils'

/** A pre-mortem memo a team can paste into a design review: risks, the lessons behind each, checks, and the Cypher. */
export function buildMemo(p: Premortem): string {
  const date = new Date().toISOString().slice(0, 10)
  const lines = [
    '# Pre-mortem',
    '',
    `*Prepared with Hindsight on ${date} from NASA's public Lessons Learned Information System (llis.nasa.gov).${p.as_of ? ` Only lessons written before ${p.as_of}.` : ''}*`,
    '',
  ]
  if (p.profile.summary) lines.push(`**Plan:** ${p.profile.summary}`, '')
  p.risks.forEach((r, i) => {
    lines.push(`## ${i + 1}. ${r.failure_mode}`, '', `${r.n_lessons} matching lessons from ${r.centers.length} centres (${yearSpan(r.years[0], r.years[1])}).`, '')
    if (r.silo)
      lines.push(`- **Silo:** '${r.silo.component}' problems of this kind were written up at ${r.silo.centers.map((c) => CENTER_NAMES[c] ?? c).join(', ')} (${yearSpan(r.silo.first, r.silo.last)}), and none of those lessons references another.`)
    if (r.recurrence)
      lines.push(`- **Came back:** LLIS-${r.recurrence.earlier} (${r.recurrence.earlier_center}, ${r.recurrence.earlier_year}) has no documented evidence its fix worked; LLIS-${r.recurrence.later} (${r.recurrence.later_center}, ${r.recurrence.later_year}) is a later mishap of the same kind.`)
    for (const l of r.lessons) lines.push(`- LLIS-${l.number} (${l.center}, ${l.year}): ${l.title}. ${l.risk ?? ''} <${l.url}>`)
    if (r.checklist.length) lines.push('', '**Checks:**', ...r.checklist.map((c) => `- [ ] ${c}`))
    lines.push('')
  })
  if (p.queries?.length) {
    lines.push('## Graph queries (Cypher on the Relate store data/lessons.rl)', '')
    p.queries.forEach((q, i) => lines.push(`${i + 1}.`, '```cypher', q.query, '```', ''))
  }
  return lines.join('\n')
}

export function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
