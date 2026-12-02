import { toast } from 'sonner'
import type { CopiedItem } from '@shared/api'
import { api } from '@/api/client'
import { useApiMutation } from '@/api/query'
import { reportError } from '@/api/errors'
import { copyText } from '@/components/common/actions/copy-text'

/**
 * Copies a snippet's code or a prompt's text from «Часто копіюю» and counts the copy. The list carries no code or
 * prompt text: the record is fetched at the moment of copying.
 */
export function useCopyItem(): (x: CopiedItem) => Promise<void> {
  const markSnippet = useApiMutation('snippets', 'markCopied', { silent: true })
  const markPrompt = useApiMutation('claude', 'markCopied', { silent: true })
  return async (x) => {
    let text: string | undefined
    try {
      text =
        x.type === 'snippet'
          ? (await api.snippets.get(x.id))?.code
          : (await api.claude.get(x.id))?.content
    } catch (e) {
      reportError(e, 'copy')
    }
    if (text === undefined) return void toast.error('Не вдалося скопіювати')
    if (await copyText(text)) (x.type === 'snippet' ? markSnippet : markPrompt).mutate(x.id)
  }
}
