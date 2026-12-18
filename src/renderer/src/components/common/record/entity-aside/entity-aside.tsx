import type { ReactElement, ReactNode } from 'react'
import type { EntityRef, Tag } from '@shared/domain/common'
import { fmtDateTime } from '@/lib/format/format'
import { TagsSection } from '../tags'
import { LinksPanel } from '../links-panel'
import { MentionsPanel } from '../mentions-panel'
import { AttachmentsPanel } from '../attachments'
import { useAsideLoaded } from './use-aside-loaded'

/**
 * Standard aside: tags, links, files, timestamps. Modules put their specific fields above it.
 * Links, mentions and files load after the record opened: they come in together, with the dates under them, once all
 * three have their data. One by one, each section pushed the ones under it down as its rows arrived.
 */
export function EntityAside({
  entity,
  tags,
  onTagsChange,
  createdAt,
  updatedAt,
  files = true,
  children
}: {
  entity: EntityRef
  tags?: Tag[]
  onTagsChange?: (tagIds: string[]) => void
  createdAt?: number
  updatedAt?: number
  files?: boolean
  children?: ReactNode
}): ReactElement {
  // A record nobody changed since creating it shows one date, not two identical lines.
  const edited = updatedAt && (!createdAt || updatedAt - createdAt > 60_000) ? updatedAt : undefined
  const loaded = useAsideLoaded(entity, files)
  return (
    <div className="flex flex-col gap-6">
      {children}
      {tags && onTagsChange && <TagsSection value={tags} onChange={onTagsChange} entity={entity} />}
      {loaded && (
        <>
          <LinksPanel entity={entity} />
          <MentionsPanel entity={entity} />
          {files && <AttachmentsPanel entity={entity} />}
          {(createdAt || edited) && (
            <div className="text-meta leading-relaxed text-muted-foreground">
              {createdAt && <div>Створено {fmtDateTime(createdAt)}</div>}
              {edited && <div>Змінено {fmtDateTime(edited)}</div>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
