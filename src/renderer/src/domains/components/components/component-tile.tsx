import { useState, type ReactElement } from 'react'
import { AlertTriangle, Component } from 'lucide-react'
import type { UiComponent } from '@shared/domain/components'
import { mdPreview } from '@/lib/format/format'
import { TagList } from '@/components/common/record/tags'
import { RecordCard } from '@/components/common/record/record-card'
import { Badge } from '@/components/ui/badge'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { ScaledPreview } from './scaled-preview'

/** The preview's backdrop: a checker, so a transparent component shows where it ends. */
const CHECKER =
  'bg-card bg-[conic-gradient(var(--surface)_25%,transparent_0_50%,var(--surface)_0_75%,transparent_0)] bg-size-[16px_16px]'

/**
 * Gallery tile, equal height for every component: fixed 16:10 preview, one-line description (the line is kept even
 * when empty) and the language with tags at the bottom. Live preview when there is code; the user's screenshot only
 * when there's nothing to render. Only a failed render is marked — a scaled-down error is unreadable. «⋯» over the
 * preview's corner on hover and focus. No hover zoom: a live preview (an iframe) re-rasterised on every frame of the
 * scale and jumped.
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
    <RecordCard layout="media" density="compact" menu={menu}>
      <RecordCard.Media>
        <RecordCard.Frame aspect="16/10" className={CHECKER}>
          {hasCode ? (
            <ScaledPreview item={item} onStatus={setStatus} />
          ) : (
            <RecordCard.Image
              path={item.coverPath}
              fallback={
                <div className="grid size-full place-items-center text-muted-foreground">
                  <Component aria-hidden className="size-8" />
                </div>
              }
            />
          )}
        </RecordCard.Frame>
      </RecordCard.Media>
      <RecordCard.Title onOpen={onOpen} entity={{ type: 'component', id: item.id }}>
        {item.title}
      </RecordCard.Title>
      <RecordCard.Overlay reveal>
        <RecordCard.OverlayMenu />
      </RecordCard.Overlay>
      {hasCode && status && !status.ok && (
        <RecordCard.Overlay side="start">
          {/* Like LivePreview's own status: a card plate, colour only in the icon — readable over any preview. */}
          <Badge
            variant="soft"
            className="bg-card text-card-foreground shadow-sm"
            title={status.error}
          >
            <AlertTriangle className="text-destructive" /> Помилка в коді
          </Badge>
        </RecordCard.Overlay>
      )}
      <RecordCard.Description className="min-h-5 line-clamp-1">
        {item.description ? mdPreview(item.description) : ' '}
      </RecordCard.Description>
      <RecordCard.Meta className="mt-2.5 gap-1.5">
        <Badge variant="outline" className="shrink-0 font-normal text-muted-foreground uppercase">
          {item.language}
        </Badge>
        <TagList tags={item.tags} max={3} className="min-w-0 flex-nowrap overflow-hidden" />
      </RecordCard.Meta>
    </RecordCard>
  )
}
