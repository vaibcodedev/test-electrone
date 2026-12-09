import { type ReactNode, type ReactElement } from 'react'
import { SectionLabel } from '@/components/common/data/section-label'

/** Aside group: title + content. View/edit comes from the record mode (one «Редагувати» per record). */
export function AsideGroup({
  title,
  children
}: {
  title: string
  children: ReactNode
}): ReactElement {
  return (
    <section className="flex flex-col gap-2">
      <SectionLabel>{title}</SectionLabel>
      {children}
    </section>
  )
}
