import { Shortcuts } from "@/components/Shortcuts";
import {
  BookOpen,
  FileText,
  History,
  MessageSquare,
  Keyboard,
  Moon,
  Plus,
  SquareCheckBig,
  Unlink,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { useTheme } from "@/hooks/useTheme";
import { api, type Lesson } from "@/lib/api";
import { go } from "@/lib/router";
import { useRuns } from "@/lib/runs";
import { CENTER_NAMES } from "@/lib/utils";

const GO_TO = [
  { label: "Runs", to: "/runs", icon: SquareCheckBig },
  { label: "Silos", to: "/silos", icon: Unlink },
  { label: "Came back", to: "/came-back", icon: History },
  { label: "Ask", to: "/ask", icon: MessageSquare },
  { label: "Lessons", to: "/lessons", icon: BookOpen },
];

/** ⌘K (groups and shortcuts after uvain/command-menu-palette on 21st.dev): go to a view, run an action, open a recent run,
 *  or find any lesson by number, mission or topic. N opens a new pre-mortem from anywhere. */
export function CommandPalette({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Lesson[]>([]);
  const [dark, setDark] = useTheme();
  const recent = useRuns().slice(0, 4);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const typing =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement;
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "n" && !typing && !e.metaKey && !e.ctrlKey && !open)
        go("/new");
      else if (e.key === "?" && !typing && !open) setHelp((h) => !h);
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [open, onOpenChange]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setHits([]);
    let live = true;
    const t = setTimeout(
      () =>
        api.search(term).then(
          (r) => live && setHits(r.results),
          () => live && setHits([]),
        ),
      180,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const run = (fn: () => void) => () => {
    onOpenChange(false);
    setQ("");
    fn();
  };
  const typing = q.trim().length >= 2;

  return (
    <>
      <CommandDialog
        open={open}
        onOpenChange={onOpenChange}
        shouldFilter={!typing}
        className="sm:max-w-[600px]"
        title="Command menu"
        description="Go to a view, run an action or find a lesson"
      >
        <CommandInput
          value={q}
          onValueChange={setQ}
          placeholder="Type a command or search lessons…"
        />
        <CommandList>
          <CommandEmpty>No match.</CommandEmpty>
          {!typing && (
            <>
              <CommandGroup heading="Actions">
                <CommandItem onSelect={run(() => go("/new"))}>
                  <Plus /> New pre-mortem <CommandShortcut>N</CommandShortcut>
                </CommandItem>
                <CommandItem onSelect={run(() => setDark(!dark))}>
                  <Moon /> {dark ? "Use light theme" : "Use dark theme"}
                </CommandItem>
                <CommandItem onSelect={run(() => setHelp(true))}>
                  <Keyboard /> Keyboard shortcuts{" "}
                  <CommandShortcut>?</CommandShortcut>
                </CommandItem>
              </CommandGroup>
              <CommandGroup heading="Go to">
                {GO_TO.map(({ label, to, icon: Icon }) => (
                  <CommandItem key={to} onSelect={run(() => go(to))}>
                    <Icon /> {label}
                  </CommandItem>
                ))}
              </CommandGroup>
              {recent.length > 0 && (
                <CommandGroup heading="Recent runs">
                  {recent.map((r) => (
                    <CommandItem
                      key={r.id}
                      value={`run ${r.title}`}
                      onSelect={run(() => go(`/runs/${r.id}`))}
                    >
                      <FileText /> {r.title}
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </>
          )}
          {hits.length > 0 && (
            <CommandGroup heading="Lessons">
              {hits.map((h) => (
                <CommandItem
                  key={h.number}
                  value={`lesson ${h.number} ${h.title}`}
                  onSelect={run(() => go(`/lessons/${h.number}`))}
                >
                  <span className="w-[82px] shrink-0 font-mono text-[12px] text-muted-foreground">
                    LLIS-{h.number}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{h.title}</span>
                  <span className="shrink-0 text-[12px] text-muted-foreground">
                    {CENTER_NAMES[h.center] ?? h.center} {h.year}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
      <Shortcuts open={help} onOpenChange={setHelp} />
    </>
  );
}
