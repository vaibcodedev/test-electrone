import type { ReactElement } from 'react'
import type { Note, NotePatch } from '@shared/domain/notes'
import { useApi, useApiMutation } from '@/api/query'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { PropertyRow } from '@/components/common/record/property-row'
import { Combobox } from '@/components/common/form/combobox'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { LIMITS } from '../../model/constants'

export function NoteDetail({ note, onClose }: { note: Note; onClose: () => void }): ReactElement {
  const update = useApiMutation('notes', 'update')
  // The toast's «Скасувати» brings a missed click on the trash straight back.
  const remove = useApiMutation('notes', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Нотатку переміщено в кошик', { type: 'note', id })
  })
  const save = (patch: NotePatch): void => update.mutate({ id: note.id, patch })
  const entity = { type: 'note' as const, id: note.id }
  const { data: folders = [] } = useApi('notes', 'folders')
  // The note's own folder is always an option: otherwise the field could not show its name.
  const folderOptions = [
    ...folders,
    ...(note.folder && !folders.includes(note.folder) ? [note.folder] : [])
  ].map((f) => ({ value: f, label: f }))
  const current = note.folder || null

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(note.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      aside={
        <EntityAside
          entity={entity}
          tags={note.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={note.createdAt}
          updatedAt={note.updatedAt}
        />
      }
    >
      <EditorStack>
        <AutoTitle
          value={note.title}
          onSave={(title) => save({ title })}
          placeholder="Назва нотатки"
          maxLength={LIMITS.title}
        />
        {/* Layout B: the folder as a chip under the title, the text at full width under it. */}
        <PropertyRow>
          <Combobox
            chip="Тека"
            value={current}
            options={folderOptions}
            placeholder="Без теки"
            searchPlaceholder="Знайти або створити теку…"
            emptyText="Тек поки немає"
            creatable
            onCreate={(f) => save({ folder: f.slice(0, LIMITS.folder) })}
            maxLength={LIMITS.folder}
            clearable
            clearLabel="Прибрати з теки"
            onChange={(v) => v !== current && save({ folder: v ?? '' })}
          />
        </PropertyRow>
        <AutoMarkdown
          label="Текст"
          value={note.body}
          onSave={(body) => save({ body })}
          placeholder="Пишіть у Markdown: заголовки, списки, посилання, блоки коду"
          maxLength={LIMITS.body}
          minHeight="320px"
        />
      </EditorStack>
    </DetailPane>
  )
}
