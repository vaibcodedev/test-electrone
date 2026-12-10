import type { ReactElement } from 'react'
import { sectionRows } from '../../model/sections'
import type { SectionView } from '../../model/types'
import { EntryList } from '../entry-list'
import { ScreenHeader } from '../screen-header'

export function SectionScreen({ section }: { section: SectionView }): ReactElement {
  const rows = sectionRows(section)
  return (
    <>
      <ScreenHeader title={section.label} back="#/" />
      {rows.length ? (
        <EntryList rows={rows} />
      ) : (
        <p className="px-1 text-muted-foreground">У цьому розділі поки порожньо.</p>
      )}
    </>
  )
}
