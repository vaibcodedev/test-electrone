import type { ReactElement, ReactNode } from 'react'

/** What each screen of a hub is for: name → one line. */
export function Screens({ items }: { items: [string, ReactNode][] }): ReactElement {
  return (
    <dl className="grid max-w-[78ch] grid-cols-[minmax(120px,max-content)_1fr] gap-x-5 gap-y-2.5 text-body leading-relaxed">
      {items.map(([name, text]) => (
        <div key={name} className="contents">
          <dt className="font-medium">{name}</dt>
          <dd className="text-foreground/80">{text}</dd>
        </div>
      ))}
    </dl>
  )
}
