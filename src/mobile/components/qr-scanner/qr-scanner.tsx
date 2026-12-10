import type { ReactElement } from 'react'
import { useQrScanner } from './use-qr-scanner'

export function QrScanner({ onCode }: { onCode: (code: string) => void }): ReactElement {
  const { video, error } = useQrScanner(onCode)
  if (error)
    return (
      <p role="status" className="text-warn">
        {error}
      </p>
    )
  return (
    <video
      ref={video}
      playsInline
      muted
      aria-label="Камера: наведіть на QR-код"
      className="aspect-square w-full rounded-3xl bg-ink object-cover"
    />
  )
}
