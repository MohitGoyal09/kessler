import { BookOpen, ChevronRight, Code2, FileText, History, Keyboard, Menu, MessageSquare, Moon, PanelLeftClose, PanelLeftOpen, Plus, Search, SquareCheckBig, Sun, Trash2, Unlink, Waypoints } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { CypherList } from '@/components/evidence/CypherList'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useSidebar } from '@/hooks/useSidebar'
import { useTheme } from '@/hooks/useTheme'
import type { Query } from '@/lib/api'
import { go, href } from '@/lib/router'
import { RunMenu } from '@/components/RunMenu'
import { ago, useRuns } from '@/lib/runs'
import { chats, useChats } from '@/lib/chats'
import { toast } from 'sonner'
import { cn, fmtInt } from '@/lib/utils'

export type Section = 'new' | 'runs' | 'silos' | 'came-back' | 'ask' | 'lessons' | 'graph'

const GROUPS: { title: string; ids: Section[] }[] = [
  { title: 'Your work', ids: ['runs', 'ask'] },
  { title: 'The graph', ids: ['graph', 'silos', 'came-back', 'lessons'] },
]

const NAV: { id: Section; label: string; icon: typeof FileText; to: string; count?: number }[] = [
  { id: 'runs', label: 'Runs', icon: SquareCheckBig, to: '/runs' },
  { id: 'graph', label: 'Knowledge graph', icon: Waypoints, to: '/graph' },
  { id: 'silos', label: 'Silos', icon: Unlink, to: '/silos', count: 637 },
  { id: 'came-back', label: 'Came back', icon: History, to: '/came-back' },
  { id: 'ask', label: 'Ask', icon: MessageSquare, to: '/ask' },
  { id: 'lessons', label: 'Lessons', icon: BookOpen, to: '/lessons', count: 2117 },
]

function NavTip({ show, label, children }: { show: boolean; label: string; children: ReactNode }) {
  if (!show) return <>{children}</>
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  )
}

function SidebarBody({ section, runId, chatId, onSearch, onNavigate, collapsed = false, onToggle }: { section: Section; runId?: string; chatId?: string; onSearch: () => void; onNavigate?: () => void; collapsed?: boolean; onToggle?: () => void }) {
  const history = useRuns()
  const talks = useChats()
  const [tab, setTab] = useState<'chats' | 'runs'>(section === 'ask' || (!history.length && talks.length) ? 'chats' : 'runs')
  useEffect(() => {
    if (section === 'ask') setTab('chats')
    else if (section === 'runs' || section === 'new') setTab('runs')
  }, [section])
  const item = cn('press flex h-9 items-center gap-2.5 rounded-lg text-[13.5px] font-medium text-fg-2 hover:bg-accent hover:text-foreground', collapsed ? 'w-9 justify-center' : 'px-2.5')
  return (
    <div className={cn('flex h-full flex-col gap-0.5', collapsed ? 'items-center px-2.5 py-3' : 'p-3')}>
      {collapsed && onToggle ? (
        // Collapsed: one slot. The logo turns into the expand button on hover or focus (pattern: ChatGPT, Claude).
        <Tooltip>
          <TooltipTrigger asChild>
            <button type="button" onClick={onToggle} aria-label="Expand sidebar" className="group press mb-3 grid size-9 place-items-center rounded-lg hover:bg-accent">
              <span aria-hidden className="grid size-6 place-items-center rounded-md bg-primary text-[13px] font-semibold text-primary-foreground group-hover:hidden group-focus-visible:hidden">
                H
              </span>
              <PanelLeftOpen className="hidden size-[18px] text-foreground group-hover:block group-focus-visible:block" strokeWidth={1.6} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">
            Expand <Kbd className="ml-1">⌘B</Kbd>
          </TooltipContent>
        </Tooltip>
      ) : (
        <div className="mb-3 flex items-center gap-2">
          <a href={href('/')} onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-[15px] font-semibold" aria-label="Hindsight home">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-md bg-primary text-[13px] text-primary-foreground">
              H
            </span>
            Hindsight
          </a>
          {onToggle && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" onClick={onToggle} aria-label="Collapse sidebar" className="press grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
                  <PanelLeftClose className="size-4" strokeWidth={1.6} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">
                Collapse <Kbd className="ml-1">⌘B</Kbd>
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      )}
      <NavTip show={collapsed} label="Search (⌘K)">
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search"
          className={cn('press mb-2 flex h-9 items-center gap-2 rounded-lg text-[13.5px] text-muted-foreground hover:text-foreground', collapsed ? 'w-9 justify-center hover:bg-accent' : 'border border-border bg-background px-2.5 hover:border-border-strong')}
        >
          <Search className="size-4 shrink-0" strokeWidth={1.6} />
          {!collapsed && (
            <>
              Search <Kbd className="ml-auto">⌘K</Kbd>
            </>
          )}
        </button>
      </NavTip>
      <NavTip show={collapsed} label="New pre-mortem (N)">
        <a
          href={href('/new')}
          onClick={onNavigate}
          aria-label="New pre-mortem"
          aria-current={section === 'new' ? 'page' : undefined}
          className={cn('press mb-4 flex h-9 items-center gap-2 rounded-lg bg-primary text-[13.5px] font-medium text-primary-foreground hover:opacity-90', collapsed ? 'w-9 justify-center' : 'px-2.5')}
        >
          <Plus className="size-4 shrink-0" />
          {!collapsed && (
            <>
              New pre-mortem <Kbd className="ml-auto bg-transparent text-primary-foreground/60">N</Kbd>
            </>
          )}
        </a>
      </NavTip>
      {GROUPS.map(({ title, ids }) => (
        <nav key={title} aria-label={title} className={cn('flex flex-col gap-0.5', collapsed ? 'items-center' : '', 'mb-3')}>
          {!collapsed && <div className="px-2.5 pb-1 text-[12px] font-medium text-muted-foreground">{title}</div>}
          {NAV.filter((n) => ids.includes(n.id)).map(({ id, label, icon: Icon, to, count }) => (
            <NavTip key={id} show={collapsed} label={label}>
              <a href={href(to)} onClick={onNavigate} aria-label={collapsed ? label : undefined} aria-current={section === id ? 'page' : undefined} className={cn(item, section === id && 'bg-selected text-foreground')}>
                <Icon className="size-4 shrink-0" strokeWidth={1.6} />
                {!collapsed && (
                  <>
                    {label}
                    {id === 'runs' && history.length > 0 && <span className="ml-auto font-mono text-[12px] text-muted-foreground tabular-nums">{history.length}</span>}
                    {count !== undefined && <span className="ml-auto font-mono text-[12px] text-muted-foreground tabular-nums">{fmtInt(count)}</span>}
                  </>
                )}
              </a>
            </NavTip>
          ))}
        </nav>
      ))}
      {!collapsed && (
        <section aria-label="History" className="flex min-h-0 flex-1 flex-col pt-1">
          <div className="flex items-center gap-2 px-2.5 pb-1.5">
            <span className="text-[12px] font-medium text-muted-foreground">History</span>
            <div role="tablist" aria-label="History type" className="ml-auto flex gap-0.5 rounded-md bg-accent p-0.5">
              {(['chats', 'runs'] as const).map((t) => (
                <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('press h-6 rounded px-2 text-[12px] font-medium capitalize', tab === t ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
                  {t}
                  <span className="ml-1 font-mono text-[11px] text-muted-foreground tabular-nums">{t === 'chats' ? talks.length : history.length}</span>
                </button>
              ))}
            </div>
          </div>
          <ul className="-mx-1 flex min-h-0 flex-col gap-0.5 overflow-y-auto px-1">
            {tab === 'runs' && (
              <>
            {history.slice(0, 8).map((r) => (
              <li key={r.id} className={cn('group relative flex h-9 items-center rounded-lg text-fg-2 hover:bg-accent hover:text-foreground has-[[data-state=open]]:bg-accent', runId === r.id && 'bg-selected text-foreground')}>
                <a href={href(`/runs/${r.id}`)} onClick={onNavigate} className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] group-hover:pr-9 group-has-[[data-state=open]]:pr-9">
                  <FileText className="size-4 shrink-0" strokeWidth={1.6} />
                  <span className="min-w-0 truncate">{r.title}</span>
                  <span className="ml-auto shrink-0 font-mono text-[12px] text-muted-foreground group-hover:invisible group-has-[[data-state=open]]:invisible">{ago(r.createdAt)}</span>
                </a>
                <RunMenu run={r} className="absolute right-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100" onDeleted={() => runId === r.id && go('/runs')} />
              </li>
            ))}
                {history.length === 0 && (
                  <li className="px-2.5 py-2 text-[12.5px] leading-relaxed text-muted-foreground">
                    No pre-mortems yet.{' '}
                    <a href={href('/new')} onClick={onNavigate} className="font-medium text-fg-2 underline decoration-border-strong underline-offset-2 hover:text-foreground">
                      Run one
                    </a>
                  </li>
                )}
              </>
            )}
            {tab === 'chats' && (
              <>
            {talks.slice(0, 8).map((c) => (
              <li key={c.id} className={cn('group relative flex h-9 items-center rounded-lg text-fg-2 hover:bg-accent hover:text-foreground', chatId === c.id && 'bg-selected text-foreground')}>
                <a href={href(`/ask/${c.id}`)} onClick={onNavigate} className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] group-hover:pr-9">
                  <MessageSquare className="size-4 shrink-0" strokeWidth={1.6} />
                  <span className="min-w-0 truncate">{c.title}</span>
                  <span className="ml-auto shrink-0 font-mono text-[12px] text-muted-foreground group-hover:invisible">{ago(c.updatedAt)}</span>
                </a>
                <button
                  type="button"
                  aria-label={`Delete chat ${c.title}`}
                  onClick={() => {
                    chats.remove(c.id)
                    if (chatId === c.id) go('/ask')
                    toast(`Deleted “${c.title}”`, { action: { label: 'Undo', onClick: () => chats.restore(c) } })
                  }}
                  className="press absolute right-1 grid size-7 place-items-center rounded-md text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-background hover:text-foreground focus-visible:opacity-100"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
                {talks.length === 0 && (
                  <li className="px-2.5 py-2 text-[12.5px] leading-relaxed text-muted-foreground">
                    No chats yet.{' '}
                    <a href={href('/ask')} onClick={onNavigate} className="font-medium text-fg-2 underline decoration-border-strong underline-offset-2 hover:text-foreground">
                      Ask the lessons
                    </a>
                  </li>
                )}
                {talks.length > 0 && (
                  <li>
                    <a href={href('/ask')} onClick={onNavigate} className="press flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[12.5px] text-muted-foreground hover:bg-accent hover:text-foreground">
                      <Plus className="size-3.5" /> New chat
                    </a>
                  </li>
                )}
              </>
            )}
          </ul>
        </section>
      )}
      <NavTip show={collapsed} label="Keyboard shortcuts (?)">
        <button
          type="button"
          onClick={() => document.dispatchEvent(new KeyboardEvent('keydown', { key: '?' }))}
          aria-label="Keyboard shortcuts"
          className={cn('press mt-auto flex h-9 items-center gap-2.5 rounded-lg text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground', collapsed ? 'w-9 justify-center' : 'px-2.5')}
        >
          <Keyboard className="size-4 shrink-0" strokeWidth={1.6} />
          {!collapsed && (
            <>
              Shortcuts <Kbd className="ml-auto">?</Kbd>
            </>
          )}
        </button>
      </NavTip>
      {!collapsed && <p className="truncate px-2.5 pt-1 font-mono text-[11.5px] text-muted-foreground">2,117 lessons · Relate graph</p>}
    </div>
  )
}

export function Sidebar(props: { section: Section; runId?: string; chatId?: string; onSearch: () => void }) {
  const [collapsed, setCollapsed] = useSidebar()
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'b' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setCollapsed(!collapsed)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [collapsed, setCollapsed])
  return (
    <aside
      aria-label="Sidebar"
      className={cn('no-print hidden shrink-0 overflow-hidden border-r border-border bg-sidebar transition-[width] duration-200 ease-out motion-reduce:transition-none lg:block', collapsed ? 'w-[56px]' : 'w-[240px]')}
    >
      <SidebarBody {...props} collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
    </aside>
  )
}

/** Top bar of every screen: menu (narrow screens), breadcrumb, actions, theme. */
export function PageHeader({ crumbs, actions, section, runId, onSearch, queries }: { crumbs: { label: string; to?: string }[]; actions?: ReactNode; section: Section; runId?: string; onSearch: () => void; queries?: Query[] }) {
  const [dark, setDark] = useTheme()
  const [menu, setMenu] = useState(false)
  return (
    <header className="no-print flex h-[52px] shrink-0 items-center gap-2 border-b border-border px-4 sm:px-6">
      <Button variant="ghost" size="icon" className="size-9 lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}>
        <Menu className="size-4" />
      </Button>
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13.5px]">
        {crumbs.map((c, i) => (
          <span key={i} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />}
            {c.to ? (
              <a href={href(c.to)} className="shrink-0 text-muted-foreground hover:text-foreground">
                {c.label}
              </a>
            ) : (
              <span className={cn('truncate', i === crumbs.length - 1 ? 'font-medium text-foreground' : 'text-muted-foreground')}>{c.label}</span>
            )}
          </span>
        ))}
      </nav>
      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        {queries && <CypherButton queries={queries} />}
        {actions}
        <Button variant="ghost" size="icon" className="size-9" aria-label={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => setDark(!dark)}>
          {dark ? <Sun className="size-4" strokeWidth={1.6} /> : <Moon className="size-4" strokeWidth={1.6} />}
        </Button>
      </div>
      <Sheet open={menu} onOpenChange={setMenu}>
        <SheetContent side="left" className="w-[260px] bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">Views and recent runs</SheetDescription>
          <SidebarBody section={section} runId={runId} onSearch={() => (setMenu(false), onSearch())} onNavigate={() => setMenu(false)} />
        </SheetContent>
      </Sheet>
    </header>
  )
}

/** The Cypher behind this screen, one click (or the backtick key) away, in the header. */
function CypherButton({ queries }: { queries: Query[] }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === '`' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) setOpen((o) => !o)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  if (!queries.length) return null
  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="sm" className="h-9 gap-1.5 px-2.5 text-muted-foreground hover:text-foreground" onClick={() => setOpen(true)}>
            <Code2 className="size-4" strokeWidth={1.6} />
            <span className="hidden sm:inline">Cypher</span>
            <span className="font-mono text-[12px] tabular-nums">{queries.length}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          The read-only queries behind this screen <Kbd className="ml-1">`</Kbd>
        </TooltipContent>
      </Tooltip>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-[560px]">
          <SheetTitle className="border-b border-border px-5 py-3.5 text-[14px]">
            Cypher behind this screen <span className="ml-1 font-mono text-[12px] font-normal text-muted-foreground">data/lessons.rl</span>
          </SheetTitle>
          <SheetDescription className="sr-only">The exact read-only queries run on the Relate store</SheetDescription>
          <div className="min-h-0 flex-1">
            <CypherList queries={queries} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

/** Small status chip: colour only here, always with a word. */
export function Chip({ tone, children, icon: Icon }: { tone: 'silo' | 'back' | 'loss' | 'ok' | 'plain'; children: ReactNode; icon?: typeof FileText }) {
  const cls = { silo: 'bg-link-soft text-link', back: 'bg-recur-soft text-recur', loss: 'bg-risk-soft text-risk', ok: 'bg-ok-soft text-ok', plain: 'bg-muted text-fg-2' }[tone]
  return (
    <span className={cn('inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-md px-2 font-sans text-[12px] font-medium whitespace-nowrap', cls)}>
      {Icon && <Icon className="size-3.5" strokeWidth={2} />}
      {children}
    </span>
  )
}
