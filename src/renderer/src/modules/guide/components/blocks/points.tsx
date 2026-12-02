import type { ReactElement, ReactNode } from 'react'

/** A titled bullet list of practical points. */
export function Points({ items }: { items: ReactNode[] }): ReactElement {
  return (
    <ul className="flex max-w-[70ch] flex-col gap-2 text-lead leading-relaxed text-foreground/85">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-chart-1" />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  )
}
