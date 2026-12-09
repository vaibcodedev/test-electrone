import type { ReactElement } from 'react'
import { ArrowUpRight, Star } from 'lucide-react'
import type { Bookmark } from '@shared/domain/bookmarks'
import { fmtRelative, mdPreview } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { IconAction } from '@/components/common/actions/icon-action'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import { TagList } from '@/components/common/record/tags'
import { FitRow } from '@/components/common/data/fit-row'
import { TEXT_TILE } from '@/lib/ui/collection-view'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { STATUS_BADGE, STATUS_LABEL } from '../../model/labels'
import { siteLabel } from '../../model/site'
import { SiteIcon } from '../site-icon'

/**
 * A bookmark in the list: favicon, title, what the site says (or that there is nothing), then one line — host, tags and, for
 * reading ones, status, progress and rating; «↗» opens the site, a click on the row opens the record.
 */
export function BookmarkRow({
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
  const about = b.description || mdPreview(b.notes)
  return (
    <RecordCard
      layout="row"
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      className="@container"
      data-bookmark-row
    >
      <RecordCard.Media>
        <SiteIcon bookmark={b} />
      </RecordCard.Media>
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'bookmark', id: b.id }}>
        {b.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      <RecordCard.Description className="line-clamp-1">
        {about || <MissingText>{NO_DESCRIPTION}</MissingText>}
      </RecordCard.Description>
      <RecordCard.Meta>
        {/* The host is what tells sites apart: it keeps its width (up to 3/5 of the line), the tags give way. */}
        <span className="max-w-3/5 shrink-0 truncate" title={b.url ? host : undefined}>
          {b.url ? host : 'Без посилання'}
        </span>
        {b.reading && (
          <Badge variant={active ? 'ink' : STATUS_BADGE[b.status]}>{STATUS_LABEL[b.status]}</Badge>
        )}
        {b.reading && b.progress > 0 && (
          <span className="hidden shrink-0 items-center gap-2 @md:flex">
            <Progress
              value={b.progress}
              aria-label={`Прогрес: ${b.progress}%`}
              className="h-1 w-16"
            />
            <span className="tabular-nums">{b.progress}%</span>
          </span>
        )}
        {b.reading && b.rating > 0 && (
          <span className="flex shrink-0 items-center gap-1 tabular-nums">
            <Star aria-hidden className="size-3 fill-current text-warn" />
            <span className="sr-only">Оцінка</span>
            {b.rating}
          </span>
        )}
        {/* Tags get only what is left (basis 0) and leave whole when it is not enough, like on the snippet card:
            squeezed into the line they shrank to «e…» stubs. */}
        <FitRow className="flex-1 basis-0">
          {b.tags.length > 0 && <TagList tags={b.tags} max={2} className={TEXT_TILE.tags} />}
        </FitRow>
        <span className="ml-auto flex shrink-0 items-center gap-3">
          <span className="hidden @xl:inline">{fmtRelative(b.createdAt)}</span>
          {b.url && (
            <IconAction label={`Відкрити ${host}`} onClick={onOpenSite} className="-mr-1">
              <ArrowUpRight />
            </IconAction>
          )}
        </span>
      </RecordCard.Meta>
    </RecordCard>
  )
}
