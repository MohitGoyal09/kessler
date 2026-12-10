/** Kessler mark (concept A, "shedding K"): a K whose lower leg breaks into debris. Drawn on a 256 grid, one colour. */
export function KesslerMark({ className, title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 256 256" className={className} fill="currentColor" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <g transform="translate(5 0)">
        <rect x="46" y="36" width="34" height="184" rx="4" />
        <path d="M80 140 L164 36 L208 36 L112 154 Z" />
        <rect x="120" y="148" width="34" height="34" rx="3" />
        <rect x="164" y="186" width="24" height="24" rx="2.5" />
        <rect x="198" y="212" width="16" height="16" rx="2" />
      </g>
    </svg>
  )
}
