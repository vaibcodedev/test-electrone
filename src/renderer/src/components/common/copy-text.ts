import { toast } from 'sonner'
import { api } from '@/lib/api'
import { reportError } from '@/lib/error-reporting'

/** Copies via the main process clipboard and says how it went; never throws. false — nothing was copied. */
export async function copyText(text: string, message = 'Скопійовано'): Promise<boolean> {
  try {
    await api.app.copyText(text)
    toast.success(message)
    return true
  } catch (e) {
    toast.error('Не вдалося скопіювати. Спробуйте ще раз.')
    reportError(e, 'copy')
    return false
  }
}
