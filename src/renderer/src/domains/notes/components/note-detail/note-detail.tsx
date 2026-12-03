import { useId, type ReactElement } from 'react'
import { Folder } from 'lucide-react'
import type { Note, NotePatch } from '@shared/domain/notes'
import { useApi, useApiMutation } from '@/api/query'
import { Field } from '@/components/common/form/field'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { Combobox } from '@/components/common/form/combobox'
import { EditHintText } from '@/components/common/record/detail-mode'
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
  const folderId = useId()

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(note.id)}
      emptyHint={
        <>
          Тексту нотатки ще немає. <EditHintText action="написати його" />
        </>
      }
      aside={
        <EntityAside
          entity={entity}
          tags={note.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={note.createdAt}
          updatedAt={note.updatedAt}
        >
          {/* Reading a note without a folder: the field hides itself (Combobox → data-empty). */}
          <Field label="Тека" htmlFor={folderId}>
            <Combobox
              id={folderId}
              value={current}
              options={folderOptions}
              icon={Folder}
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
          </Field>
        </EntityAside>
      }
    >
      <EditorStack>
        <AutoTitle
          value={note.title}
          onSave={(title) => save({ title })}
          placeholder="Назва нотатки"
          maxLength={LIMITS.title}
        />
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
