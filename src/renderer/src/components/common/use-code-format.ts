import { useCallback, useState } from 'react'
import type { EditorView } from '@uiw/react-codemirror'
import { toast } from 'sonner'
import { canFormat, formatCode } from '@/lib/format/format-code'
import { fmtNumber } from '@/lib/format/format'
import { reportError } from '@/api/errors'
import type { CodeLanguage } from '@/lib/format/code-language'

/**
 * Prettier for a code field: replaces the whole doc in one transaction, so Ctrl+Z restores the original; onChange
 * fires from it. Takes the view as an argument: the button passes the mounted one, the Shift+Alt+F command gets it
 * from CodeMirror, so the keymap holds no ref and the editor is only reconfigured when language or limit change.
 */
export function useCodeFormat(
  language: CodeLanguage,
  maxLength: number | undefined
): { formatting: boolean; runFormat: (view: EditorView) => Promise<void> } {
  const [formatting, setFormatting] = useState(false)
  const runFormat = useCallback(
    async (view: EditorView): Promise<void> => {
      if (!canFormat(language)) return
      setFormatting(true)
      try {
        const source = view.state.doc.toString()
        // Format to the width the editor actually shows: with a fixed 100 a narrow pane kept wrapping lines,
        // and «Форматувати» looked like it did nothing.
        const columns = Math.floor(view.contentDOM.clientWidth / view.defaultCharacterWidth) - 2
        const width = Math.min(120, Math.max(60, columns || 100))
        const formatted = await formatCode(source, language, width)
        if (maxLength && formatted.length > maxLength) {
          toast.error(`Після форматування код перевищить ліміт у ${fmtNumber(maxLength)} символів`)
          return
        }
        if (formatted === source) toast('Код уже відформатовано')
        else view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: formatted } })
      } catch (e) {
        // Prettier speaks English («Unexpected token (3:5)»): only the line goes to the person.
        const line = (e as { loc?: { start?: { line?: number } } }).loc?.start?.line
        if (line) {
          // A mistake in the person's code, not in Vault: nothing for the log.
          toast.error(
            `Не вдалося відформатувати: синтаксична помилка в рядку ${line}. Виправте її й спробуйте ще раз.`
          )
        } else {
          toast.error('Не вдалося відформатувати код. Спробуйте ще раз.')
          reportError(e, 'code:format')
        }
      } finally {
        setFormatting(false)
      }
    },
    [language, maxLength]
  )
  return { formatting, runFormat }
}
