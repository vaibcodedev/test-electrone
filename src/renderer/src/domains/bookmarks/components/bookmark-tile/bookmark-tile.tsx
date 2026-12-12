import type { ReactElement } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { Bookmark } from '@shared/domain/bookmarks'
import { mdPreview } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { IconAction } from '@/components/common/actions/icon-action'
import { NO_DESCRIPTION, RecordCard } from '@/components/common/record/record-card'
import { MissingText } from '@/components/common/feedback/missing-text'
import { TagList } from '@/components/common/record/tags'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { STATUS_BADGE, STATUS_LABEL } from '../../model/labels'
import { siteLabel } from '../../model/site'
import { AddLinkButton } from '../add-link-button'
import { LinkPreview } from '../link-preview'
import { SiteIcon } from '../site-icon'
import { TILES } from '../../model/skeleton'

/**
 * A bookmark in the grid. With a picture (the site's or the person's) it is a media tile: the picture on top. Without
 * one it is a text tile — the site's icon or letter, the title, what the site says — with no empty picture area, as
 * tall as a media tile (TILES.rowHeight). The bottom line is the same in both: the host on the left, «Читаю»-type status (reading ones only) and «↗»
 * on the right; a bookmark without an address gets «Додати посилання» there. A thin progress line only for reading
 * ones. A click on the tile opens the record beside the grid.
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
  const withImage = !!b.imagePath
  const about = b.description || mdPreview(b.notes)
  // A description that is only an address (a search link pasted as the note) says nothing the host does not.
  const showAbout = !withImage && !!about && !/^https?:\/\//i.test(about.trim())
  // Only reading ones have a progress.
  const showProgress = b.reading && b.progress > 0
  const status = b.reading && (
    <Badge variant={active ? 'ink' : STATUS_BADGE[b.status]} className="shrink-0">
      {STATUS_LABEL[b.status]}
    </Badge>
  )
  return (
    <RecordCard
      layout={withImage ? 'media' : 'stack'}
      density="compact"
      accent={active ? 'ink' : 'paper'}
      selected={active}
      menu={menu}
      data-bookmark-tile
      data-tile-kind={withImage ? 'media' : 'text'}
      // As tall as a tile with a picture: a row of text tiles is not shorter than the grid's (and its skeleton's)
      // row, so the page doesn't move when the bookmarks come; the host line stays on the bottom edge.
      style={withImage ? undefined : { minHeight: TILES.rowHeight }}
    >
      <RecordCard.Media>
        {withImage ? (
          <RecordCard.Frame>
            <LinkPreview bookmark={b} />
          </RecordCard.Frame>
        ) : (
          <SiteIcon bookmark={b} />
        )}
      </RecordCard.Media>
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'bookmark', id: b.id }}>
        {b.title}
      </RecordCard.Title>
      <RecordCard.Menu />
      {showAbout && (
        <RecordCard.Body className="mt-1.5">
          <p className="line-clamp-4 text-caption text-muted-foreground">{about}</p>
        </RecordCard.Body>
      )}
      {/* Nothing at all (not a bare address, which the host line already says): said in words, as in the list row. */}
      {!withImage && !about && (
        <RecordCard.Body className="mt-1.5">
          <p className="text-caption">
            <MissingText>{NO_DESCRIPTION}</MissingText>
          </p>
        </RecordCard.Body>
      )}
      {/* On the bottom edge, above the host line — straight under the title it read as an underline. */}
      {showProgress && (
        <div className="[grid-area:progress] mt-4">
          <Progress value={b.progress} aria-label={`Прогрес: ${b.progress}%`} className="h-1" />
        </div>
      )}
      <RecordCard.Badges>
        {b.tags.length > 0 && <TagList tags={b.tags} max={2} />}
      </RecordCard.Badges>
      <RecordCard.Meta className="mt-2 flex-wrap gap-x-2 gap-y-1.5">
        {b.url ? (
          <>
            {withImage && <SiteIcon bookmark={b} size="sm" />}
            <span className="min-w-0 flex-1 truncate" title={b.url}>
              {host}
            </span>
            {status}
            <IconAction label={`Відкрити ${host}`} onClick={onOpenSite} className="-mr-1 shrink-0">
              <ArrowUpRight />
            </IconAction>
          </>
        ) : (
          <>
            <AddLinkButton id={b.id} />
            {status && <span className="ml-auto">{status}</span>}
          </>
        )}
      </RecordCard.Meta>
    </RecordCard>
  )
}
