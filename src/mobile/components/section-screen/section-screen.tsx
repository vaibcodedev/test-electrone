import type { ReactElement } from 'react'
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

/** A section as a Vault page: the title with its count, its totals in tiles, a warning, the records as cards. */
export function SectionScreen({ section }: { section: SectionView }): ReactElement {
  const rows = sectionRows(section)
  return (
    <>
      <TopBar back={{ href: '#/', label: 'Розділи' }} />
      <PaperPanel key={section.id} className="min-h-[calc(100dvh-5rem)]">
        <ScreenHeader title={section.label} count={section.count} countForms={RECORDS} />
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
        {rows.length ? (
          <EntryList rows={rows} />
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
