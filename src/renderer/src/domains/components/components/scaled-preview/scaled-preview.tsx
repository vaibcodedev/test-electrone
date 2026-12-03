import { useEffect, useRef, useState, type ReactElement } from 'react'
import type { UiComponent } from '@shared/domain/components'
import { LivePreview } from '@/components/common/editor/live-preview'
import { PREVIEW_H, PREVIEW_W } from '../../model/constants'

/** Live preview rendered at a fixed virtual size and scaled to the tile width, centred. */
export function ScaledPreview({
  item,
  onStatus
}: {
  item: Pick<UiComponent, 'code' | 'language' | 'previewBg'>
  onStatus: (s: { ok: boolean; error?: string }) => void
}): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / PREVIEW_W))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={box} className="pointer-events-none absolute inset-0">
      <div
        className="origin-top-left"
        style={{ width: PREVIEW_W, height: PREVIEW_H, transform: `scale(${scale})` }}
      >
        <LivePreview
          code={item.code}
          language={item.language}
          bg={item.previewBg}
          debounce={0}
          showStatus={false}
          // The tile's own badge tells about an error; the sandbox's scaled-down red block would be unreadable.
          quiet
          onStatus={onStatus}
          className="size-full rounded-none ring-0"
        />
      </div>
    </div>
  )
}
