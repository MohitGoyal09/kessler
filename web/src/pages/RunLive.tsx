import { Boxes, Check, History, Orbit, Unlink } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Probe } from "@/components/Probe";
import { Spinner } from "@/components/primitives";
import { Chip } from "@/components/shell";
import { Button } from "@/components/ui/button";
import type { StageEvent } from "@/lib/api";
import { CENTER_NAMES, cn, fmtInt } from "@/lib/utils";

type Of<S extends StageEvent["stage"]> = Extract<StageEvent, { stage: S }>;

/** Count up to `to` over ~700 ms (instant with reduced motion). */
function useCountUp(to: number) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return setN(to);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return n;
}

/** The plan with every component the model found marked, so the user sees what was read. */
function MarkedPlan({ text, terms }: { text: string; terms: string[] }) {
  const parts = useMemo(() => {
    const words = [...new Set(terms.filter((t) => t.length > 2))].sort(
      (a, b) => b.length - a.length,
    );
    if (!words.length) return [text];
    const re = new RegExp(
      `(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
      "gi",
    );
    return text.split(re);
  }, [text, terms]);
  const lower = new Set(terms.map((t) => t.toLowerCase()));
  return (
    <p className="line-clamp-5 text-[14px] leading-relaxed text-fg-2">
      {parts.map((p, i) =>
        lower.has(p.toLowerCase()) ? (
          <mark
            key={i}
            className="rounded-[4px] bg-foreground px-1 text-background"
          >
            {p}
          </mark>
        ) : (
          p
        ),
      )}
    </p>
  );
}

function Step({
  n,
  title,
  state,
  children,
}: {
  n: number;
  title: string;
  state: "wait" | "run" | "done";
  children?: ReactNode;
}) {
  return (
    <li className="group/step relative pb-7 pl-10 last:pb-0">
      <span
        aria-hidden
        className="absolute top-7 bottom-0 left-[13px] w-px bg-border group-last/step:hidden"
      />
      <span
        className={cn(
          "absolute top-0 left-0 grid size-7 place-items-center rounded-full border text-[12px] font-medium transition-colors duration-300",
          state === "done"
            ? "border-foreground bg-foreground text-background"
            : state === "run"
              ? "border-foreground text-foreground"
              : "border-border text-muted-foreground",
        )}
      >
        {state === "done" ? (
          <Check className="size-3.5" strokeWidth={2.5} />
        ) : state === "run" ? (
          <Spinner className="size-3.5" />
        ) : (
          n
        )}
      </span>
      <div
        className={cn(
          "pt-0.5 text-[14.5px] font-medium",
          state === "wait" && "text-muted-foreground",
          state === "run" && "pulse-text",
        )}
      >
        {title}
      </div>
      {children && <div className="rise mt-3">{children}</div>}
    </li>
  );
}

interface Props {
  plan: string;
  asOf: string | null;
  events: StageEvent[];
  done: boolean;
  onCancel?: () => void;
  /** Card only, no page header: for embedding (the landing page replay). */
  bare?: boolean;
}

/** A pre-mortem as it happens (pattern: Perplexity/Linear progressive steps): each stage appears when the server finishes
 *  it, with the evidence it produced: the words read, the graph nodes matched, the lessons and centres found, the risks. */
export function RunLive({
  plan,
  asOf,
  events,
  done,
  onCancel,
  bare = false,
}: Props) {
  const get = <S extends StageEvent["stage"]>(s: S) =>
    events.find((e) => e.stage === s) as Of<S> | undefined;
  const profile = get("profile");
  const matched = get("matched");
  const graph = get("graph");
  const lessons = get("lessons");
  const risks = get("risks");
  const count = useCountUp(lessons?.matched ?? graph?.lessons ?? 0);
  const centres = Object.entries(lessons?.centres ?? {}).slice(0, 8);
  const top = Math.max(1, ...centres.map(([, v]) => v));
  const stage = risks ? 4 : lessons ? 3 : matched ? 2 : profile ? 1 : 0;
  const state = (i: number) =>
    done || stage > i ? "done" : stage === i ? "run" : "wait";
  const heading = done
    ? "Opening the report…"
    : [
        "Reading your plan…",
        "Finding it in the graph…",
        "Searching 2,117 lessons…",
        "Ranking the risks…",
        "Ranking the risks…",
      ][stage];
  return (
    <div
      className={
        bare ? "w-full" : "mx-auto w-full max-w-[760px] px-4 py-12 sm:px-6"
      }
    >
      {!bare && (
        <div className="flex items-center gap-4">
          <Probe size={56} busy={!done} />
          <div className="min-w-0">
            <h1
              className="text-[24px] leading-tight font-semibold tracking-[-0.02em]"
              aria-live="polite"
            >
              {heading}
            </h1>
            <p className="mt-1 text-[13.5px] text-muted-foreground">
              Checking your plan against NASA's lessons learned
              {asOf ? `, written before ${asOf}` : ""}.
            </p>
          </div>
          {!done && (
            <Button
              variant="outline"
              size="sm"
              className="ml-auto h-9 shrink-0"
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}
        </div>
      )}

      <ol
        className={cn(
          !bare && "mt-9",
          "rounded-[20px] border border-border bg-card p-6 shadow-lift",
        )}
      >
        <Step n={1} title="Read the plan" state={state(0)}>
          <MarkedPlan text={plan} terms={profile?.components ?? []} />
          {profile &&
            (profile.subsystems.length > 0 || profile.missions.length > 0) && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {profile.subsystems.map((s) => (
                  <Chip key={s} tone="plain">
                    {s}
                  </Chip>
                ))}
              </div>
            )}
        </Step>
        <Step n={2} title="Find it in the graph" state={state(1)}>
          {matched && (
            <div className="flex flex-wrap gap-1.5">
              {matched.components.length === 0 && (
                <span className="text-[13px] text-muted-foreground">
                  No named component in the graph; matching by subsystem and
                  text.
                </span>
              )}
              {matched.components.map((c, i) => (
                <span
                  key={c}
                  style={{ animationDelay: `${i * 40}ms` }}
                  className="rise inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-muted px-2 text-[12.5px] text-fg-2"
                >
                  <Boxes className="size-3.5 text-muted-foreground" /> {c}
                </span>
              ))}
              {matched.missions.map((m) => (
                <span
                  key={m}
                  className="rise inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-muted px-2 text-[12.5px] text-fg-2"
                >
                  <Orbit className="size-3.5 text-muted-foreground" /> {m}
                </span>
              ))}
            </div>
          )}
        </Step>
        <Step n={3} title="Search the lessons" state={state(2)}>
          {(graph || lessons) && (
            <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
              <div>
                <div className="text-[34px] leading-none font-semibold tracking-[-0.02em] tabular-nums">
                  {fmtInt(count)}
                </div>
                <div className="mt-1.5 text-[12.5px] text-muted-foreground">
                  lessons match
                  {lessons && (
                    <>
                      <br />
                      {fmtInt(graph?.by_component ?? 0)} share a component,{" "}
                      {fmtInt(lessons.similar_text)} read alike
                    </>
                  )}
                </div>
              </div>
              {centres.length > 0 && (
                <div>
                  <div className="mb-2 text-[12px] text-muted-foreground">
                    Where the{" "}
                    {Object.values(lessons?.centres ?? {}).reduce(
                      (a, b) => a + b,
                      0,
                    )}{" "}
                    strongest were written
                  </div>
                  <ul
                    className="space-y-1.5"
                    aria-label="Where the strongest lessons were written"
                  >
                    {centres.map(([c, v]) => (
                      <li
                        key={c}
                        className="grid grid-cols-[86px_1fr_28px] items-center gap-2 text-[12.5px]"
                      >
                        <span className="truncate text-fg-2">
                          {CENTER_NAMES[c] ?? c}
                        </span>
                        <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <span
                            className="bar-in block h-full rounded-full bg-foreground"
                            style={{ width: `${(v / top) * 100}%` }}
                          />
                        </span>
                        <span className="text-right font-mono text-[11.5px] text-muted-foreground tabular-nums">
                          {v}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </Step>
        <Step n={4} title="Rank the risks" state={state(3)}>
          {risks && (
            <ul className="divide-y divide-border rounded-xl border border-border">
              {risks.risks.map((k, i) => (
                <li
                  key={k.failure_mode}
                  style={{ animationDelay: `${i * 70}ms` }}
                  className="rise flex items-center gap-3 px-3.5 py-2.5"
                >
                  <span className="w-5 font-mono text-[12px] text-muted-foreground">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium">
                    {k.failure_mode}
                  </span>
                  <span className="hidden text-[12px] text-muted-foreground sm:inline">
                    {k.n_lessons} lessons · {k.centres} centres
                  </span>
                  {k.silo && (
                    <Chip tone="silo" icon={Unlink}>
                      Silo
                    </Chip>
                  )}
                  {k.recurrence && (
                    <Chip tone="back" icon={History}>
                      Came back
                    </Chip>
                  )}
                  {k.severe > 0 && <Chip tone="loss">{k.severe} lost</Chip>}
                </li>
              ))}
            </ul>
          )}
        </Step>
      </ol>
    </div>
  );
}
