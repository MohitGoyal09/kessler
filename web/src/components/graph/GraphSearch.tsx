import { Boxes, Orbit, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command'
import { api } from '@/lib/api'
import { cn, fmtInt } from '@/lib/utils'

type Hit = { name: string; lessons: number }

/** One field to centre the graph: type a component or a mission; suggestions come from the graph (pattern: Linear/Raycast
 *  combobox). Empty focus shows the most-documented ones. Arrow keys and Enter pick, Esc closes. */
export function GraphSearch({ onPick }: { onPick: (kind: 'component' | 'mission', name: string) => void }) {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [hits, setHits] = useState<{ components: Hit[]; missions: Hit[] } | null>(null)
  const [active, setActive] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => {
      api.suggest(text).then(
        (h) => {
          setHits(h)
          // Keep a highlighted row so Enter always picks the best match.
          setActive(h.components[0] ? `component:${h.components[0].name}` : h.missions[0] ? `mission:${h.missions[0].name}` : '')
        },
        () => setHits({ components: [], missions: [] }),
      )
    }, 120)
    return () => clearTimeout(t)
  }, [text, open])
  useEffect(() => {
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [])
  const pick = (kind: 'component' | 'mission', name: string) => {
    setOpen(false)
    setText('')
    onPick(kind, name)
  }
  const row = (kind: 'component' | 'mission', h: Hit) => (
    <CommandItem key={kind + h.name} value={`${kind}:${h.name}`} onSelect={() => pick(kind, h.name)} className="gap-2.5">
      {kind === 'component' ? <Boxes className="size-4" /> : <Orbit className="size-4" />}
      <span className="min-w-0 flex-1 truncate">{h.name}</span>
      <span className="font-mono text-[11.5px] text-muted-foreground tabular-nums">{fmtInt(h.lessons ?? 0)}</span>
    </CommandItem>
  )
  return (
    <div ref={box} className="relative w-[380px] max-w-[calc(100vw-2rem)]">
      <Command shouldFilter={false} value={active} onValueChange={setActive} className="overflow-visible bg-transparent" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
        <div className={cn('flex h-11 items-center gap-2 rounded-xl border border-border bg-card/95 px-3 shadow-lift backdrop-blur', open && 'border-border-strong')}>
          <Search className="size-4 shrink-0 text-muted-foreground" />
          <label htmlFor="graph-focus" className="sr-only">
            Centre the graph on a component or mission
          </label>
          <input
            id="graph-focus"
            value={text}
            onChange={(e) => (setText(e.target.value), setOpen(true))}
            onFocus={() => setOpen(true)}
            placeholder="Search a component or mission…"
            className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-muted-foreground"
            role="combobox"
            aria-expanded={open}
            aria-controls="graph-focus-list"
            onKeyDown={(e) => {
              // cmdk listens on the Command root; forward arrow/enter from our own input.
              if (['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key) && !open) setOpen(true)
            }}
          />
        </div>
        {open && (
          <CommandList id="graph-focus-list" className="absolute top-12 left-0 z-20 max-h-[360px] w-full rounded-xl border border-border bg-popover p-1 shadow-lift">
            {!hits && <div className="px-3 py-3 text-[13px] text-muted-foreground">Looking…</div>}
            {hits && <CommandEmpty>No component or mission called “{text}”.</CommandEmpty>}
            {hits && hits.components.length > 0 && <CommandGroup heading={text ? 'Components' : 'Most documented components'}>{hits.components.map((h) => row('component', h))}</CommandGroup>}
            {hits && hits.missions.length > 0 && <CommandGroup heading={text ? 'Missions' : 'Most documented missions'}>{hits.missions.map((h) => row('mission', h))}</CommandGroup>}
          </CommandList>
        )}
      </Command>
    </div>
  )
}
