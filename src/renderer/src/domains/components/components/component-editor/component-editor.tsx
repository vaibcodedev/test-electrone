import { useEffect, useRef, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { Sparkles } from 'lucide-react'
import {
  COMPONENT_LANGUAGES,
  PREVIEW_BACKGROUNDS,
  type ComponentPatch,
  type PreviewBackground,
  type UiComponent
} from '@shared/domain/components'
import { api } from '@/api/client'
import { invalidateAll, useApiMutation } from '@/api/query'
import { reportError } from '@/api/errors'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Segmented } from '@/components/common/form/segmented'
import { RecordMode } from '@/components/common/record/record-mode'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription } from '@/components/ui/empty'
import { CodeEditor } from '@/components/common/editor/code-editor'
import { LivePreview } from '@/components/common/editor/live-preview'
import { EditHintText } from '@/components/common/record/detail-mode'
import { useRecordMode } from '@/components/common/record/use-record-mode'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { LanguageSuggestion } from '@/components/common/editor/autosave'
import { BG_LABEL, LIMITS, type Layout } from '../../model/constants'
import { STARTER } from '../../model/starter'
import { ComponentSidePanel } from '../component-side-panel'
import { ComponentToolbar } from '../component-toolbar'
import { PreviewImportsInfo } from '../preview-imports-info'

/** Component record page: view first, «Редагувати» / E to change it (docs/design-system.md → Просмотр и редактирование). */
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

  // «Скасувати» / Esc on a fresh component settle asynchronously: by then the person may be on another page,
  // and navigating back to the gallery would pull them away from it.
  const alive = useRef(true)
  const back = (): void => {
    if (alive.current) void navigate('/components')
  }
  // Leaving an untouched new component (arrow, sidebar) discards it, as DetailPane does for list modules;
  // the server re-checks, so a late autosave wins. A remount in between (StrictMode) keeps it.
  useEffect(() => {
    alive.current = true
    const ref = { type: 'component' as const, id: item.id }
    return () => {
      alive.current = false
      setTimeout(() => {
        if (alive.current) return
        api.trash
          .discardDraft(ref)
          .then((discarded) => discarded && invalidateAll())
          .catch((e) => reportError(e, 'component-page:discardDraft'))
      }, 800)
    }
  }, [item.id])
  const noCode = !code.trim()
  // Editing an empty component: «Вставити приклад» stands above the editor, which gives up its height.
  const editorHeight = mode.editing && noCode ? 'calc(100vh - 250px)' : 'calc(100vh - 210px)'
  // Reading a component without code: a hint what to fill instead of a tall empty editor with a lone «1».
  const emptyView = !mode.editing && noCode
  // Nothing to render while reading: the hint takes the preview's place too, even in «Лише прев’ю».
  const showCode = layout !== 'preview' || emptyView
  const showPreview = layout !== 'code' && !emptyView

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
          {showCode && (
            <RecordMode mode={mode}>
              <div className="flex min-w-0 flex-1 flex-col gap-2 @max-3xl:min-h-80 @max-3xl:flex-none">
                {emptyView ? (
                  <Empty className="min-w-0 flex-1 border border-dashed border-input">
                    <EmptyDescription className="text-body">
                      Коду ще немає. <EditHintText action="вставити компонент" />
                    </EmptyDescription>
                  </Empty>
                ) : (
                  <>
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
                  </>
                )}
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
          {showPreview && (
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
