import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { go } from '@/lib/router'
import { runs, type Run } from '@/lib/runs'
import { cn } from '@/lib/utils'

/** Delete with an Undo toast: destructive actions are reversible for a few seconds instead of asking first. */
export function deleteRun(run: Run, after?: () => void) {
  runs.remove(run.id)
  after?.()
  toast(`Deleted “${run.title}”`, { action: { label: 'Undo', onClick: () => (runs.restore(run), go(`/runs/${run.id}`)) } })
}

/** ··· menu for a run (sidebar recent item, runs table): Rename, Delete. */
export function RunMenu({ run, className, onDeleted }: { run: Run; className?: string; onDeleted?: () => void }) {
  const [renaming, setRenaming] = useState(false)
  const [title, setTitle] = useState(run.title)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`Actions for ${run.title}`} onClick={(e) => e.stopPropagation()} className={cn('press grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground', className)}>
            <MoreHorizontal className="size-4" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44" onClick={(e) => e.stopPropagation()}>
          <DropdownMenuItem onSelect={() => (setTitle(run.title), setRenaming(true))}>
            <Pencil className="size-4" /> Rename
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => deleteRun(run, onDeleted)}>
            <Trash2 className="size-4" /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent className="sm:max-w-[420px]" onClick={(e) => e.stopPropagation()}>
          <DialogTitle>Rename run</DialogTitle>
          <DialogDescription className="sr-only">Give this pre-mortem a name you will recognise</DialogDescription>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              runs.rename(run.id, title)
              setRenaming(false)
            }}
          >
            <label htmlFor="run-title" className="sr-only">
              Run name
            </label>
            <Input id="run-title" autoFocus value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
            <DialogFooter className="mt-4">
              <Button type="button" variant="ghost" onClick={() => setRenaming(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!title.trim()}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
