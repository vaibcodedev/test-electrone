import type { ReactElement } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Bookmark } from '@shared/domain/bookmarks'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { IconAction } from '@/components/common/actions/icon-action'
import { RecordCard } from '@/components/common/record/record-card'
import { TagList } from '@/components/common/record/tags'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { STATUS_BADGE, STATUS_LABEL } from '../model/labels'
import { siteLabel } from '../model/site'
import { LinkPreview } from './link-preview'
import { SiteIcon } from './site-icon'

/**
 * A bookmark in the grid: the site's picture (or its colour and icon), the title in two lines, the host with «↗»
 * that opens the site, tags. Reading ones add «Читаю»-type status and a thin progress line. A click on the tile
 * opens the record beside the grid.
 */
export function BookmarkTile({
  bookmark: b,
  active,
  onOpen,
  onOpenSite,
  menu
}: {
  bookmark: Bookmark
  active: boolean
  onOpen: () => void
  onOpenSite: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const host = siteLabel(b.url)
  const reading = b.reading
  return (
    <RecordCard
      layout="media"
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      data-bookmark-tile
    >
      <RecordCard.Media>
        <RecordCard.Frame>
          <LinkPreview bookmark={b} />
        </RecordCard.Frame>
      </RecordCard.Media>
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'bookmark', id: b.id }}>
        {b.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      <RecordCard.Badges>
        {reading && (
          <Badge variant={active ? 'ink' : STATUS_BADGE[b.status]}>{STATUS_LABEL[b.status]}</Badge>
        )}
        {b.tags.length > 0 && <TagList tags={b.tags} max={2} />}
      </RecordCard.Badges>
      {reading && b.progress > 0 && (
        <RecordCard.Body className="mt-2.5">
          <Progress value={b.progress} aria-label={`Прогрес: ${b.progress}%`} className="h-1" />
        </RecordCard.Body>
      )}
      <RecordCard.Meta className="mt-2">
        {b.url ? (
          <>
            <SiteIcon bookmark={b} size="sm" />
            <span className="min-w-0 flex-1 truncate" title={b.url}>
              {host}
            </span>
            <IconAction label={`Відкрити ${host}`} onClick={onOpenSite} className="-mr-1 shrink-0">
              <ArrowUpRight />
            </IconAction>
          </>
        ) : (
          <span className="truncate">Без посилання</span>
        )}
      </RecordCard.Meta>
    </RecordCard>
  )
}
