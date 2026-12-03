import type { ReactElement, ReactNode } from 'react'

/** Numbered steps — only where the order really matters (first day, setup). */
export function Steps({ items }: { items: ReactNode[] }): ReactElement {
  return (
    <ol className="flex max-w-[70ch] flex-col gap-2.5">
      {items.map((it, i) => (
        <li key={i} className="flex gap-3 text-lead leading-relaxed text-foreground/85">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-foreground/8 text-caption font-semibold tabular-nums">
            {i + 1}
          </span>
          <span>{it}</span>
        </li>
      ))}
    </ol>
  )
}
