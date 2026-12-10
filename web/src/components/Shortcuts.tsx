import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Kbd } from '@/components/ui/kbd'

const GROUPS: [string, [string[], string][]][] = [
  ['Anywhere', [[['⌘', 'K'], 'Search and commands'], [['N'], 'New pre-mortem'], [['⌘', 'B'], 'Collapse sidebar'], [['`'], 'Show Cypher queries'], [['?'], 'This list']]],
  ['Plan box', [[['⌘', '↵'], 'Run pre-mortem']]],
  ['Run', [[['J'], 'Next risk'], [['K'], 'Previous risk']]],
  ['Ask', [[['↵'], 'Send'], [['⇧', '↵'], 'New line'], [['Esc'], 'Stop the answer']]],
]

export function Shortcuts({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogTitle>Keyboard shortcuts</DialogTitle>
        <DialogDescription className="sr-only">Every shortcut in Hindsight</DialogDescription>
        <div className="space-y-5">
          {GROUPS.map(([title, rows]) => (
            <section key={title}>
              <h3 className="mb-1.5 text-[12px] font-medium text-muted-foreground">{title}</h3>
              <dl>
                {rows.map(([keys, label]) => (
                  <div key={label} className="flex h-9 items-center justify-between border-b border-border text-[13.5px] last:border-b-0">
                    <dt>{label}</dt>
                    <dd className="flex gap-1">
                      {keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
