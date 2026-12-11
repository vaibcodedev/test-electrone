import type { ReactElement, ReactNode } from 'react'
import { siteLabel } from '@/domains/bookmarks/model/site'
import { fmtDateTime } from '@/lib/format/format'
import type { Entry, SectionView } from '../../model/types'
import { sectionHref } from '../../lib/route'
import { EntryTags } from '../entry-tags'
import { PaperPanel } from '../paper-panel'
import { RecordBlock } from '../record-block'
import { ScreenHeader } from '../screen-header'
import { SiteMark } from '../site-mark'
import { TopBar } from '../top-bar'

/** A record, read only, laid out like Vault's record view: badges, headline, its blocks, tags, when it changed. */
export function RecordScreen({
  section,
  entry,
  children
}: {
  section: Pick<SectionView, 'id' | 'label'>
  entry: Entry
  /** Under the heading: what can be added from the record («Запустити прогін», «Погашення»). */
  children?: ReactNode
}): ReactElement {
  return (
    <>
      <TopBar back={{ href: sectionHref(section.id), label: section.label }} />
      <PaperPanel key={entry.key}>
        <ScreenHeader title={entry.title} marks={entry.marks} record>
          {entry.site && (
            <div className="flex items-center gap-2 text-caption text-muted-foreground">
              <SiteMark url={entry.site.url} title={entry.site.title} size="sm" />
              <span className="min-w-0 truncate">{siteLabel(entry.site.url)}</span>
            </div>
          )}
        </ScreenHeader>
        {children}
        {entry.blocks.map((block, i) => (
          <RecordBlock key={i} block={block} />
        ))}
        {entry.tags.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="text-caption leading-snug font-semibold text-muted-foreground">Мітки</h2>
            <EntryTags names={entry.tags} />
          </section>
        )}
        {entry.updatedAt !== undefined && (
          <p className="text-meta text-muted-foreground">Змінено {fmtDateTime(entry.updatedAt)}</p>
        )}
      </PaperPanel>
    </>
  )
}
