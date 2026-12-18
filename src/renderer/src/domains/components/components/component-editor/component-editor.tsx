import { useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Sparkles } from 'lucide-react'
import {
  COMPONENT_LANGUAGES,
  PREVIEW_BACKGROUNDS,
  type ComponentPatch,
  type PreviewBackground,
  type UiComponent
} from '@shared/domain/components'
import { useApiMutation } from '@/api/query'
import { useStillCurrent } from '@/hooks/record/use-still-current'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Segmented } from '@/components/common/form/segmented'
import { RecordMode } from '@/components/common/record/record-mode'
import { Button } from '@/components/ui/button'
import { CodeEditor } from '@/components/common/editor/code-editor'
import { LivePreview } from '@/components/common/editor/live-preview'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { LanguageSuggestion } from '@/components/common/editor/autosave'
import { BG_LABEL, LIMITS, type Layout } from '../../model/constants'
import { STARTER } from '../../model/starter'
import { ComponentSidePanel } from '../component-side-panel'
import { ComponentToolbar } from '../component-toolbar'
import { PreviewImportsInfo } from '../preview-imports-info'

/**
 * Component record page: always editable, saves itself (saveModel 'auto', docs/design-system.md → Перегляд і
 * редагування запису). The live preview follows the typed code by its own debounce, not the saves.
 */
export function ComponentEditor({ item }: { item: UiComponent }): ReactElement {
  const navigate = useNavigate()
  const mode = useRecordMode(item.id, 'component')
  const update = useApiMutation('components', 'update')
  // No confirmation: the trash is reversible, and the toast's «Скасувати» brings a missed click straight back.
  const remove = useApiMutation('components', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Компонент переміщено в кошик', { type: 'component', id })
  })
  const save = (patch: ComponentPatch): void => update.mutate({ id: item.id, patch })
  const [layout, setLayout] = useState<Layout>('split')

  const [title, setTitle] = useAutosave(item.title, (title) => title.trim() && save({ title }))
  const [code, setCode] = useAutosave(item.code, (code) => save({ code }), 800)

  // Esc / «← Компоненти» wait for the last save first: by then the person may be on another page, and navigating
  // back to the gallery would pull them away from it.
  const stillHere = useStillCurrent(item.id)
  const back = (): void => {
    if (stillHere()) void navigate('/components')
  }
  const noCode = !code.trim()
  // An empty component: «Вставити приклад» stands above the editor, which gives up its height.
  const editorHeight = noCode ? 'calc(100vh - 250px)' : 'calc(100vh - 210px)'

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ComponentToolbar
        item={item}
        mode={mode}
        title={title}
        onTitle={setTitle}
        layout={layout}
        onLayout={setLayout}
        save={save}
        onBack={back}
        onDelete={() => {
          remove.mutate(item.id)
          back()
        }}
      />

      {/* Narrow page (AI chat, small window): code, preview and the side card stack and scroll instead of
          squeezing into slivers. */}
      <div className="@container flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex flex-1 flex-col gap-3 p-3 @3xl:min-h-0 @3xl:flex-row">
          {layout !== 'preview' && (
            <RecordMode mode={mode}>
              <div className="flex min-w-0 flex-1 flex-col gap-2 @max-3xl:min-h-80 @max-3xl:flex-none">
                {noCode && (
                  // As tall as the preview's header row, so the editor and the preview start level.
                  <div className="flex h-8 shrink-0 items-center">
                    <Button
                      variant="soft"
                      size="xs"
                      onClick={() => setCode(STARTER[item.language])}
                    >
                      <Sparkles /> Вставити приклад
                    </Button>
                  </div>
                )}
                <CodeEditor
                  value={code}
                  onChange={setCode}
                  language={item.language}
                  minHeight={editorHeight}
                  maxLength={LIMITS.code}
                  maxHeight={editorHeight}
                  className="flex-1"
                />
                <LanguageSuggestion
                  code={item.code}
                  language={item.language}
                  languages={COMPONENT_LANGUAGES}
                  onSwitch={(language) => save({ language })}
                />
              </div>
            </RecordMode>
          )}
          {/* The preview and its background are a way of looking at the record: always available. */}
          {layout !== 'code' && (
            <div className="flex min-w-0 flex-1 flex-col gap-2 @max-3xl:h-96 @max-3xl:flex-none">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1">
                  <span className="text-caption font-medium text-muted-foreground">
                    Живе прев’ю
                  </span>
                  <PreviewImportsInfo />
                </div>
                <Segmented<PreviewBackground>
                  size="xs"
                  value={item.previewBg}
                  onChange={(previewBg) => save({ previewBg })}
                  options={PREVIEW_BACKGROUNDS.map((b) => ({ value: b, label: BG_LABEL[b] }))}
                />
              </div>
              <LivePreview
                code={code}
                language={item.language}
                bg={item.previewBg}
                className="flex-1"
              />
            </div>
          )}
          <RecordMode mode={mode}>
            <ComponentSidePanel item={item} save={save} />
          </RecordMode>
        </div>
      </div>
    </div>
  )
}
