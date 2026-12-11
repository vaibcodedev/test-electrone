import type { ReactElement } from 'react'
import { CircleAlert, Inbox, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { OutboxView } from '../../lib/outbox-controller'
import { addHref } from '../../lib/route'
import { SECTION_FORMS } from '../../model/forms'
import { sectionIcon } from '../../model/nav'
import type { PendingItem } from '../../model/pending'
import { pendingRows, sectionRows } from '../../model/sections'
import type { SectionView } from '../../model/types'
import { EmptyView } from '../empty-view'
import { EntryList } from '../entry-list'
import { FigureTiles } from '../figure-tiles'
import { OutboxNotice } from '../outbox-notice'
import { PaperPanel } from '../paper-panel'
import { ScreenHeader } from '../screen-header'
import { TopBar } from '../top-bar'

const RECORDS: [string, string, string] = ['запис', 'записи', 'записів']
const NONE: PendingItem[] = []

/**
 * A section as a Vault page: the title with its count, its totals in tiles, a warning, the records as cards — and,
 * where Vault takes additions, «Додати» on the top bar and what was added here over the records.
 */
export function SectionScreen({
  section,
  pending = NONE,
  canAdd = false,
  outbox
}: {
  section: SectionView
  /** Added on this phone: waiting for Vault, refused, just added. */
  pending?: PendingItem[]
  /** Vault takes additions here: «Додати». */
  canAdd?: boolean
  outbox?: Pick<OutboxView, 'problem' | 'notice'>
}): ReactElement {
  const rows = [...pendingRows(pending), ...sectionRows(section)]
  return (
    <>
      <TopBar back={{ href: '#/', label: 'Розділи' }}>
        {canAdd && (
          <Button asChild variant="lime" size="lg">
            <a href={addHref(SECTION_FORMS[section.id][0])}>
              <Plus /> Додати
            </a>
          </Button>
        )}
      </TopBar>
      <PaperPanel key={section.id} className="min-h-[calc(100dvh-5rem)]">
        <ScreenHeader title={section.label} count={section.count} countForms={RECORDS} />
        {outbox && <OutboxNotice view={outbox} />}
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
            hint={
              canAdd
                ? 'Додайте перший тут кнопкою «Додати» або у Vault на комп’ютері.'
                : 'Додайте їх у Vault на комп’ютері — тут вони з’являться після оновлення.'
            }
          />
        )}
      </PaperPanel>
    </>
  )
}
