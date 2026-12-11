import type { ReactElement, ReactNode } from 'react'
import { CircleAlert, Inbox } from 'lucide-react'
import { sectionIcon } from '../../model/nav'
import { sectionRows } from '../../model/sections'
import type { SectionView } from '../../model/types'
import { EmptyView } from '../empty-view'
import { EntryList } from '../entry-list'
import { FigureTiles } from '../figure-tiles'
import { PaperPanel } from '../paper-panel'
import { ScreenHeader } from '../screen-header'
import { TopBar } from '../top-bar'

const RECORDS: [string, string, string] = ['запис', 'записи', 'записів']

/**
 * A section as a Vault page: the title with its count, its totals in tiles, a warning, the page's filter row, the
 * records as cards.
 */
export function SectionScreen({
  section,
  period,
  filters,
  empty
}: {
  section: SectionView
  /** The month the totals and the records are of, over the totals (filtered-section). */
  period?: ReactNode
  /** The page's filter row (filtered-section). */
  filters?: ReactNode
  /** Instead of «Записів поки немає» (nothing under the filters). */
  empty?: ReactNode
}): ReactElement {
  const rows = sectionRows(section)
  return (
    <>
      <TopBar back={{ href: '#/', label: 'Розділи' }} />
      <PaperPanel key={section.id} className="min-h-[calc(100dvh-5rem)]">
        <ScreenHeader title={section.label} count={section.count} countForms={RECORDS} />
        {period}
        {section.summary && <FigureTiles items={section.summary} tone="summary" />}
        {section.notice && (
          <p
            role="status"
            className="flex items-start gap-2 rounded-2xl bg-warn/12 px-4 py-3 text-body text-warn"
          >
            <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {section.notice}
          </p>
        )}
        {filters}
        {rows.length ? (
          <EntryList rows={rows} />
        ) : empty ? (
          empty
        ) : (
          <EmptyView
            icon={sectionIcon(section.id) ?? Inbox}
            title="Записів поки немає"
            hint="Додайте їх у Vault на комп’ютері — тут вони з’являться після оновлення."
          />
        )}
      </PaperPanel>
    </>
  )
}
