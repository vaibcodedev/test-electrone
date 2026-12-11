import { toast } from 'sonner'
import { CLIPBOARD_CLEAR_SECONDS, type CredentialCopy } from '@shared/domain/credentials'
import { api } from '@/api/client'
import { reportError } from '@/api/errors'

/**
 * Copies a secret in main: it never passes through the renderer, and the clipboard clears itself in 30 s. Never
 * throws; false — nothing was copied.
 */
export async function copySecret(arg: CredentialCopy, what: string): Promise<boolean> {
  try {
    await api.credentials.copy(arg)
    toast.success(`${what} — скопійовано`, {
      description: `Буфер обміну очиститься через ${CLIPBOARD_CLEAR_SECONDS} с`
    })
    return true
  } catch (e) {
    toast.error((e as Error).message || 'Не вдалося скопіювати. Спробуйте ще раз.')
    reportError(e, 'copy secret')
    return false
  }
}
