import { cn } from '@/lib/utils'

/** Probe, Hindsight's mascot: a small spacecraft with one eye that looks back. Idle it drifts and blinks; `busy` makes it scan. */
export function Probe({ size = 56, busy = false, className }: { size?: number; busy?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={cn('probe-float text-foreground', busy && 'probe-scan', className)} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      {/* solar panels */}
      <rect x="3" y="27" width="15" height="11" rx="1.5" />
      <path d="M8 27v11M13 27v11M3 32.5h15" opacity=".5" />
      <rect x="46" y="27" width="15" height="11" rx="1.5" />
      <path d="M51 27v11M56 27v11M46 32.5h15" opacity=".5" />
      <path d="M18 32.5h4M42 32.5h4" />
      {/* body */}
      <rect x="22" y="22" width="20" height="21" rx="5" className="fill-background" />
      {/* antenna and beacon */}
      <path d="M32 22v-7" />
      <path d="M26.5 13.5a7.5 7.5 0 0 1 11 0" />
      <circle cx="32" cy="9.5" r="2" className="probe-beacon fill-foreground" stroke="none" />
      {/* the eye */}
      <g className="probe-eye">
        <circle cx="32" cy="32" r="5" />
        <circle cx="32" cy="32" r="2" className="fill-foreground" stroke="none" />
      </g>
      {/* thruster */}
      <path d="M28 43l-1.5 4h11L36 43" />
    </svg>
  )
}
