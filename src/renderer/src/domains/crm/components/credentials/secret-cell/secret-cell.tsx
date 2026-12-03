import { useEffect, useRef, useState, type ReactElement } from 'react'
import { Copy, Eye, EyeOff } from 'lucide-react'
import { toast } from 'sonner'
import { type CredentialSecretRef } from '@shared/domain/credentials'
import { api } from '@/api/client'
import { IconAction } from '@/components/common/actions/icon-action'
import { copySecret } from '../../../model/copy-secret'
import { ValueCell } from '../value-cell'

/** «Показати» shows a secret this long, then hides it again. */
const REVEAL_MS = 10_000

/**
 * A secret: dots, «Показати» for 10 s, «Скопіювати» (main copies it and clears the clipboard in 30 s). The value
 * is asked for only on «Показати» and forgotten when it hides.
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
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const hide = (): void => {
    clearTimeout(timer.current)
    setShown(null)
  }
  const show = async (): Promise<void> => {
    try {
      const value = await api.credentials.reveal(secret)
      setShown(value)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setShown(null), REVEAL_MS)
    } catch (e) {
      toast.error((e as Error).message)
    }
  }
  const lower = label.toLowerCase()
  return (
    <ValueCell
      label={label}
      wide={multiline && shown !== null}
      value={
        shown === null ? (
          '••••••••••'
        ) : multiline ? (
          <span className="block max-h-40 overflow-auto whitespace-pre-wrap break-all">
            {shown}
          </span>
        ) : (
          shown
        )
      }
    >
      <IconAction
        label={shown !== null ? `Сховати: ${lower}` : `Показати: ${lower}`}
        onClick={() => (shown !== null ? hide() : void show())}
      >
        {shown !== null ? <EyeOff /> : <Eye />}
      </IconAction>
      <IconAction label={`Скопіювати: ${lower}`} onClick={() => void copySecret(secret, label)}>
        <Copy />
      </IconAction>
    </ValueCell>
  )
}
