import { useRef, useState } from 'react'
import type { PhoneStatus } from '@shared/domain/phone/status'
import { useApiMutation } from '@/api/query'
import { CLOUD_STEP_LABEL } from '../../model/phone'

export interface CloudAction {
  /** Runs with the saved token; without one — asks for it first (`asking`). */
  start: () => void
  /** With a token just pasted. */
  withToken: (token: string) => void
  asking: boolean
  cancel: () => void
  /** The step's label while it runs. */
  busy: string | null
  error: string | null
}

/**
 * «Оновити сховище» / «Видалити сховище»: one click with the saved Cloudflare token; when Vault has none (never saved,
 * or Cloudflare refused it), the card asks for a new one in place.
 */
export function useCloudAction(
  status: PhoneStatus,
  method: 'updateCloud' | 'removeCloud',
  successMessage: string,
  /** Done: the status after it and the address before it (events may have re-rendered the card meanwhile). */
  onDone?: (next: PhoneStatus, urlBefore: string | null) => void
): CloudAction {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const urlBefore = useRef<string | null>(null)
  const action = useApiMutation('phone', method, {
    silent: true,
    successMessage,
    onSuccess: (next) => {
      setAsking(false)
      setError(null)
      onDone?.(next, urlBefore.current)
    },
    onError: (e) => setError(e.message)
  })
  const { step } = status.cloud
  return {
    start: () => {
      urlBefore.current = status.url
      setError(null)
      if (status.cloud.token) action.mutate(undefined)
      else setAsking(true)
    },
    withToken: (token) => {
      urlBefore.current = status.url
      action.mutate({ token })
    },
    // A refused token is forgotten by main: then a new one is asked for right here.
    asking: asking || (error !== null && !status.cloud.token),
    cancel: () => {
      setAsking(false)
      setError(null)
    },
    busy: action.isPending ? (step ? CLOUD_STEP_LABEL[step] : 'Перевіряю токен…') : null,
    error
  }
}
