import { useEffect, useMemo, useRef, type ReactElement } from 'react'
import CodeMirror, {
  EditorView,
  Prec,
  keymap,
  type ReactCodeMirrorRef
} from '@uiw/react-codemirror'
import { Wand2 } from 'lucide-react'
import { canFormat } from '@/lib/format/format-code'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { CodeLanguage } from '@/lib/format/code-language'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import {
  baseTheme,
  escapeReleasesTab,
  languageExtension,
  lengthFilter,
  vaultTheme
} from './code-editor-setup'
import { useCodeFormat } from './use-code-format'

/** Editable code with syntax highlighting (CodeMirror 6). */
export function CodeEditor({
  value,
  onChange,
  language = 'typescript',
  minHeight = '160px',
  maxHeight,
  readOnly: readOnlyProp,
  className,
  placeholder,
  lineNumbers = true,
  autoFocus,
  maxLength
}: {
  value: string
  onChange?: (value: string) => void
  language?: CodeLanguage
  minHeight?: string
  maxHeight?: string
  readOnly?: boolean
  className?: string
  placeholder?: string
  lineNumbers?: boolean
  autoFocus?: boolean
  /** Same as an input's maxLength: edits that would exceed it are dropped (the server would reject them). */
  maxLength?: number
}): ReactElement {
  const viewMode = useReadOnly()
  const readOnly = readOnlyProp || viewMode
  const cm = useRef<ReactCodeMirrorRef>(null)
  const { formatting, runFormat } = useCodeFormat(language, maxLength)
  const formattable = !readOnly && canFormat(language)

  const extensions = useMemo(
    () => [
      ...languageExtension(language),
      baseTheme,
      EditorView.lineWrapping,
      escapeReleasesTab(),
      Prec.high(
        keymap.of([
          {
            key: 'Shift-Alt-f',
            run: (view) => {
              void runFormat(view)
              return true
            }
          }
        ])
      ),
      ...(maxLength ? [lengthFilter(maxLength)] : [])
    ],
    [language, maxLength, runFormat]
  )

  // Re-measure once web fonts are in: gutter and line heights depend on the mono font.
  useEffect(() => {
    void document.fonts?.ready.then(() => cm.current?.view?.requestMeasure())
  }, [])

  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-col overflow-hidden rounded-2xl bg-(--code-bg)',
        // Dark theme: the code background is all but the card's own, a field needs the inputs' border to be seen.
        !readOnly && 'dark:border dark:border-input',
        // Focus like every field: the 2px inner ring (field-ring) — CodeMirror's own outline is off (code-editor-setup).
        !readOnly && 'focus-within:field-ring',
        className
      )}
    >
      {/* Only where Prettier can format: for plain text a disabled button just took a strip above the code. */}
      {formattable && (
        <div className="flex justify-end px-2 pt-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="code"
                size="xs"
                disabled={formatting}
                onClick={() => {
                  const view = cm.current?.view
                  if (view) void runFormat(view)
                }}
              >
                <Wand2 /> Форматувати
              </Button>
            </TooltipTrigger>
            <TooltipContent>Prettier · Shift+Alt+F</TooltipContent>
          </Tooltip>
        </div>
      )}
      <CodeMirror
        ref={cm}
        value={value}
        onChange={onChange}
        theme={vaultTheme}
        extensions={extensions}
        readOnly={readOnly}
        editable={!readOnly}
        // Reading: as tall as the code (one line stays one line), not an empty block of minHeight.
        minHeight={readOnly ? undefined : minHeight}
        maxHeight={maxHeight}
        placeholder={placeholder}
        autoFocus={autoFocus}
        basicSetup={{
          lineNumbers,
          foldGutter: false,
          highlightActiveLine: !readOnly,
          highlightActiveLineGutter: !readOnly,
          autocompletion: false,
          searchKeymap: true,
          tabSize: 2
        }}
      />
    </div>
  )
}
