import type { ReactElement, ReactNode } from 'react'

/** A labelled block of the record, as the module shows it while reading. */
export function Part({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <section className="flex min-w-0 flex-col gap-2">
      <h3 className="text-caption font-semibold text-muted-foreground">{label}</h3>
      {children}
    </section>
  )
}
