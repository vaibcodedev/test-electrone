import type { ReactElement } from 'react'
import { Trash2 } from 'lucide-react'
import {
  COMPONENT_LANGUAGES,
  type ComponentLanguage,
  type ComponentPatch,
  type UiComponent
} from '@shared/domain/components'
import { Segmented } from '@/components/common/form/segmented'
import { RecordMode } from '@/components/common/record/record-mode'
import type { DetailMode } from '@/components/common/record/detail-mode-model'
import { InlineTitle } from '@/components/common/record/inline-title'
import { EditToggle } from '@/components/common/record/detail-mode'
import { PinButtons } from '@/components/common/record/pin-buttons'
import { IconAction } from '@/components/common/actions/icon-action'
import { Confirm } from '@/components/common/feedback/confirm'
import { trashQuestion, useDeleteQuestion } from '@/hooks/record/use-delete-question'
import { BackLink } from '@/components/common/record/back-link'
import { LAYOUTS, LIMITS, type Layout } from '../../model/constants'

/**
 * Back · title · language (record fields, follow the view/edit mode) · layout (a view setting, always
 * switchable) · pin · trash · «Редагувати» / «Скасувати»·«Зберегти».
 */
export function ComponentToolbar({
  item,
  mode,
  title,
  onTitle,
  layout,
  onLayout,
  save,
  onBack,
  onDelete
}: {
  item: Pick<UiComponent, 'id' | 'language'>
  mode: DetailMode
  title: string
  onTitle: (title: string) => void
  layout: Layout
  onLayout: (layout: Layout) => void
  save: (patch: ComponentPatch) => void
  onBack: () => void
  onDelete: () => void
}): ReactElement {
  const question = useDeleteQuestion()
  return (
    // items-start: with a two-line title the controls stay next to its first line. pl-3 / pr-5: the edges of the
    // editor under it (its p-3, plus the 8px scrollbar lane on the right).
    <header className="flex flex-wrap items-start gap-3 border-b border-border py-3 pr-5 pl-3">
      {/* The way back of every record page (BackLink), on the title's first line (h-9). Esc while reading goes back
          to the gallery; while editing Esc leaves editing (EditToggle). */}
      <div className="flex h-9 items-center">
        <BackLink
          label="Компоненти"
          closesDetail={!mode.editing}
          onClick={() => (mode.confirmClose ? mode.confirmClose(onBack) : onBack())}
        />
      </div>
      <RecordMode mode={mode}>
        {/* Two lines at most: a 500-character title no longer pushes the editor half a screen down. */}
        <div className="min-w-0 flex-[1_1_14rem]">
          <InlineTitle
            value={title}
            onChange={onTitle}
            maxLength={LIMITS.title}
            // 2lh + the top padding only (as InlineTitle): any more showed the tops of a third line.
            className={mode.editing ? 'max-h-[calc(2lh+0.25rem)] overflow-y-auto' : 'line-clamp-2'}
          />
        </div>
        {/* Every control is centred on the title's first line (h-9): the language badge and the layout switch sat at different heights. */}
        <div className="ml-auto flex h-9 items-center">
          <Segmented<ComponentLanguage>
            size="xs"
            value={item.language}
            onChange={(language) => save({ language })}
            options={COMPONENT_LANGUAGES.map((l) => ({ value: l, label: l.toUpperCase() }))}
          />
        </div>
      </RecordMode>
      {/* Outside RecordMode: view mode would hide the unselected layouts, and layout never changes the record. */}
      <div className="ml-auto flex min-h-9 flex-wrap items-center justify-end gap-3">
        <Segmented<Layout>
          value={layout}
          onChange={onLayout}
          size="xs"
          options={LAYOUTS.map((l) => ({ value: l.value, title: l.label, label: <l.icon /> }))}
        />
        <PinButtons entity={{ type: 'component', id: item.id }} />
        {/* Like DetailPane: a question only when files or time go along; the toast offers «Скасувати». */}
        <IconAction
          size="icon-sm"
          label="У кошик"
          onClick={() => question.ask(trashQuestion({ type: 'component', id: item.id }), onDelete)}
        >
          <Trash2 />
        </IconAction>
        {question.confirm && <Confirm {...question.confirm} />}
        <EditToggle mode={mode} onClose={onBack} />
      </div>
    </header>
  )
}
