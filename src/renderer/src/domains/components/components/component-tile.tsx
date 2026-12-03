import { useState, type ReactElement } from 'react'
import { AlertTriangle, Component } from 'lucide-react'
import type { UiComponent } from '@shared/domain/components'
import { fileUrl } from '@/lib/platform/files'
import { mdPreview } from '@/lib/format/format'
import { clickableProps } from '@/lib/platform/clickable'
import { TagList } from '@/components/common/record/tags'
import { FavoriteMark } from '@/components/common/record/favorite-mark'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { RecordMenuTile } from '@/components/common/record-menu'
import { ScaledPreview } from './scaled-preview'

/**
 * Gallery tile, equal height for every component: fixed 16:10 preview, one-line description and a
 * tags row that are always reserved. Live preview when there is code; the user's screenshot only
 * when there's nothing to render. Only a failed render is marked — a scaled-down error is unreadable.
 */
export function ComponentTile({
  item,
  onOpen,
  menu
}: {
  item: Pick<
    UiComponent,
    'id' | 'title' | 'language' | 'description' | 'code' | 'coverPath' | 'previewBg' | 'tags'
  >
  onOpen: () => void
  menu: RecordMenuBinding
}): ReactElement {
  const [status, setStatus] = useState<{ ok: boolean; error?: string } | null>(null)
  const hasCode = !!item.code.trim()
  return (
    // «⋯» over the preview's corner on hover and focus, like the gallery tile (12px in clears the preview's curve).
    <RecordMenuTile
      menu={menu}
      onHover
      buttonClassName="absolute top-3 right-3 size-8 bg-card text-foreground shadow-sm hover:bg-card"
    >
      <Card
        {...clickableProps(onOpen)}
        // rounded-2xl (24) = the preview's 18 + the 6px frame: with Card's own 28 the preview's corner looked off.
        className="group tile h-full min-w-0 gap-0 overflow-hidden rounded-2xl p-1.5 text-left"
      >
        <div className="relative isolate aspect-16/10 overflow-clip rounded-xl bg-card bg-[conic-gradient(var(--surface)_25%,transparent_0_50%,var(--surface)_0_75%,transparent_0)] bg-size-[16px_16px] [contain:paint]">
          {/* No hover zoom: a live preview (an iframe) re-rasterised on every frame of the scale and jumped, and a transformed child leaked past the rounded corners. */}
          <div className="absolute inset-0">
            {hasCode ? (
              <ScaledPreview item={item} onStatus={setStatus} />
            ) : item.coverPath ? (
              <img
                src={fileUrl(item.coverPath)}
                alt=""
                className="size-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="grid size-full place-items-center text-muted-foreground">
                <Component className="size-8" />
              </div>
            )}
          </div>
          {hasCode && status && !status.ok && (
            // Like LivePreview's own status: soft on card, colour only in the icon — readable over any preview.
            <Badge
              variant="soft"
              className="absolute top-2.5 left-2.5 bg-card text-foreground shadow-sm"
              title={status.error}
            >
              <AlertTriangle className="text-destructive" /> Помилка в коді
            </Badge>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 px-2.5 pt-3 pb-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate text-body font-semibold">{item.title}</span>
              <FavoriteMark entity={{ type: 'component', id: item.id }} />
            </span>
            <Badge
              variant="outline"
              className="shrink-0 font-normal text-muted-foreground uppercase"
            >
              {item.language}
            </Badge>
          </div>
          <div className="min-h-5 truncate text-caption text-muted-foreground">
            {item.description ? mdPreview(item.description) : ' '}
          </div>
          <div className="mt-auto flex min-h-6 min-w-0 items-center overflow-hidden pt-1">
            <TagList tags={item.tags} max={3} className="flex-nowrap" />
          </div>
        </div>
      </Card>
    </RecordMenuTile>
  )
}
