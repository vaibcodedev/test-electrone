import type { ReactElement } from 'react'
import type { PhoneSection } from '@shared/domain/phone'
import { Badge } from '@/components/ui/badge'
import { sectionHref } from '../../lib/route'
import type { Entry } from '../../model/types'
import { RecordBlock } from '../record-block'
import { ScreenHeader } from '../screen-header'

/** A record: read only. */
export function RecordScreen({
  section,
  entry
}: {
  section: PhoneSection
  entry: Entry
}): ReactElement {
  return (
    <>
      <ScreenHeader title={entry.title} back={sectionHref(section)}>
        {entry.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {entry.tags.map((tag) => (
              <Badge key={tag}>{tag}</Badge>
            ))}
          </div>
        )}
      </ScreenHeader>
      {entry.blocks.map((block, i) => (
        <RecordBlock key={`${entry.key}-${i}`} block={block} />
      ))}
    </>
  )
}
