import type { ReactElement } from 'react'
import { useAutosave } from '@/hooks/form/use-autosave'
import { FieldError } from '@/components/ui/field'
import { overLimitText } from '@/lib/form/limits'
import { CodeEditor } from '@/components/common/editor/code-editor'
import type { CodeLanguage } from '@/lib/format/code-language'
import { useReadOnly } from '@/components/common/record/detail-mode-model'

/** Code editor (CodeMirror — shadcn has no code editor), framed like the other fields. */
export function AutoCode({
  value,
  onSave,
  language,
  lineNumbers,
  minHeight,
  placeholder,
  maxLength
}: {
  value: string
  onSave: (value: string) => void
  language: CodeLanguage
  lineNumbers?: boolean
  minHeight?: string
  placeholder?: string
  maxLength?: number
}): ReactElement {
  const readOnly = useReadOnly()
  const [draft, setDraft] = useAutosave(value, onSave, 800)
  // Reading an empty field: no dark box with a placeholder that reads as content — the Field hides itself
  // (globals.css → empty fields) and the pane's «only a title» hint can show.
  if (readOnly && !draft.trim()) return <div data-empty hidden />
  return (
    <>
      <CodeEditor
        value={draft}
        onChange={setDraft}
        language={language}
        lineNumbers={lineNumbers}
        minHeight={minHeight}
        placeholder={placeholder}
        maxLength={maxLength}
        className="rounded-xl"
      />
      {/* Code stored before the limit was lowered: it opens and can be shortened, nothing is cut. */}
      {!readOnly && maxLength !== undefined && draft.length > maxLength && (
        <FieldError className="text-caption">{overLimitText(draft.length, maxLength)}</FieldError>
      )}
    </>
  )
}
