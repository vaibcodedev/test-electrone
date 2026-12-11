import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { type CredentialSecretRef } from '@shared/domain/credentials'
import { api } from '@/api/client'
import { IconAction } from '@/components/common/actions/icon-action'
import { copySecret } from '../../../model/copy-secret'
import { CopyAction } from '../copy-action'
import { ValueCell } from '../value-cell'

/** «Показати» shows a secret this long, then hides it again. */
const REVEAL_MS = 10_000

/**
 * A secret: dots, «Показати» for 10 s with the seconds left beside it, «Скопіювати» (main copies it and clears the
 * clipboard in 30 s). The value is asked for only on «Показати» and forgotten when it hides — or when the card
 * folds (the row unmounts).
 */
export function SecretCell({
  label,
  secret,
  multiline
}: {
  label: string
  secret: CredentialSecretRef
  multiline?: boolean
}): ReactElement {
  const [shown, setShown] = useState<string | null>(null)
  const [until, setUntil] = useState(0)
  const [now, setNow] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  // The countdown beside a shown secret; nothing ticks while it is hidden.
  useEffect(() => {
    if (shown === null) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [shown])
  const hide = (): void => {
    clearTimeout(timer.current)
    setShown(null)
  }
  const show = async (): Promise<void> => {
    try {
      const value = await api.credentials.reveal(secret)
      const at = Date.now()
      setShown(value)
      setNow(at)
      setUntil(at + REVEAL_MS)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setShown(null), REVEAL_MS)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  const lower = label.toLowerCase()
  const left = Math.max(1, Math.ceil((until - now) / 1000))
  return (
    <ValueCell
      label={label}
      wide={multiline && shown !== null}
      value={
        shown === null ? (
          <>
            <span aria-hidden>••••••••••</span>
            <span className="sr-only">приховано</span>
          </>
        ) : multiline ? (
          <span className="block max-h-40 overflow-auto">{shown}</span>
        ) : (
          shown
        )
      }
    >
      {shown !== null && (
        <span
          className="text-meta text-muted-foreground tabular-nums"
          title="Сховається саме"
          data-reveal-left
        >
          {left} с
        </span>
      )}
      <IconAction
        label={shown !== null ? `Сховати: ${lower}` : `Показати: ${lower}`}
        onClick={() => (shown !== null ? hide() : void show())}
      >
        {shown !== null ? <EyeOff /> : <Eye />}
      </IconAction>
      <CopyAction label={`Скопіювати: ${lower}`} onCopy={() => copySecret(secret, label)} />
    </ValueCell>
  )
}
