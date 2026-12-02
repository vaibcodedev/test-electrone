import { lazy, Suspense, useState, type ComponentType, type ReactElement } from 'react'
import { overlays } from '@/registry'
import type { ShellOverlay } from '@/registry/types'
import { useUi } from '@/stores/ui-store'

interface LoadedOverlay {
  overlay: ShellOverlay
  Host: ComponentType
}

let cache: readonly LoadedOverlay[] | undefined

/** Built on first render, once: `lazy()` must not be recreated, or every render would remount the host. */
function loadedOverlays(): readonly LoadedOverlay[] {
  cache ??= overlays().map((overlay) => ({ overlay, Host: lazy(overlay.load) }))
  return cache
}

const always = (): boolean => true

function OverlaySlot({ overlay, Host }: LoadedOverlay): ReactElement | null {
  const wanted = useUi(overlay.mountOn ?? always)
  // The host's chunk loads the first time it is wanted, not on every start; once mounted it stays, so the
  // closing animation is not cut off.
  const [mounted, setMounted] = useState(false)
  if (wanted && !mounted) setMounted(true)
  if (!mounted) return null
  return (
    <Suspense fallback={null}>
      <Host />
    </Suspense>
  )
}

/** Hosts that domains keep next to the page (manifest `overlays`), e.g. «Нова платформа» of freelance. */
export function DomainOverlays(): ReactElement {
  return (
    <>
      {loadedOverlays().map((o) => (
        <OverlaySlot key={o.overlay.id} {...o} />
      ))}
    </>
  )
}
