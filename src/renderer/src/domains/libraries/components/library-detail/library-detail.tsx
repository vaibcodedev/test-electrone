import type { ReactElement } from 'react'
import {
  LIBRARY_STATUS_LABEL,
  LIBRARY_STATUSES,
  type Library,
  type LibraryPatch,
  type LibraryStatus
} from '@shared/domain/libraries'
import { useApiMutation } from '@/api/query'
import { Field } from '@/components/common/form/field'
import { LinkInput } from '@/components/common/form/link-input'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { PropertyRow } from '@/components/common/record/property-row'
import { toastTrashed } from '@/components/common/feedback/trash-toast'
import { TextField } from '@/components/common/form/text-field'
import {
  AutoMarkdown,
  AutoTitle,
  EditorStack,
  TextareaBlock
} from '@/components/common/editor/autosave'
import { LIMITS } from '../../model/constants'
import { InstallCommand } from '../install-command'
import { LinkButtons } from '../link-buttons'

/**
 * Reading: the command with a copy button (the list's own copy row is hidden while a record is open).
 * Not a file of its own while the editor kit lives in another domain (план.md §24, stage 4).
 */
function InstallField({
  lib,
  save
}: {
  lib: Pick<Library, 'name' | 'installCmd'>
  save: (patch: LibraryPatch) => void
}): ReactElement | null {
  const readOnly = useReadOnly()
  if (readOnly) {
    if (!lib.installCmd.trim()) return null
    return (
      <Field label="Команда встановлення">
        <InstallCommand cmd={lib.installCmd} />
      </Field>
    )
  }
  return (
    <TextField
      label="Команда встановлення"
      value={lib.installCmd}
      onSave={(installCmd) => save({ installCmd })}
      maxLength={LIMITS.installCmd}
      spellCheck={false}
      placeholder={`Напр.: npm i ${lib.name}`}
      inputClassName="font-mono"
    />
  )
}

export function LibraryDetail({
  lib,
  onClose
}: {
  lib: Library
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('libraries', 'update')
  // The toast's «Скасувати» brings a missed click on the trash straight back.
  const remove = useApiMutation('libraries', 'remove', {
    onSuccess: (_r, id) => toastTrashed('Бібліотеку переміщено в кошик', { type: 'library', id })
  })
  const save = (patch: LibraryPatch): void => update.mutate({ id: lib.id, patch })
  const entity = { type: 'library' as const, id: lib.id }

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(lib.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      headerExtra={<LinkButtons lib={lib} variant="soft" />}
      aside={
        <EntityAside
          entity={entity}
          tags={lib.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={lib.createdAt}
          updatedAt={lib.updatedAt}
          files={false}
        />
      }
    >
      <EditorStack>
        <AutoTitle
          value={lib.name}
          onSave={(name) => save({ name })}
          placeholder="Назва пакета"
          maxLength={LIMITS.name}
        />
        {/* Layout B: the status as a chip under the title, the notes at full width, the empty extras folded. */}
        <PropertyRow>
          <ChoiceChip<LibraryStatus>
            label="Статус"
            value={lib.status}
            options={LIBRARY_STATUSES.map((s) => ({ value: s, label: LIBRARY_STATUS_LABEL[s] }))}
            onChange={(status) => save({ status })}
          />
        </PropertyRow>
        <TextareaBlock
          label="Для чого"
          value={lib.purpose}
          onSave={(purpose) => save({ purpose })}
          maxLength={LIMITS.purpose}
          placeholder="Форми, анімації, слайдери…"
        />
        <AutoMarkdown
          label="Нотатки"
          value={lib.notes}
          onSave={(notes) => save({ notes })}
          placeholder="Як підключити, підводні камені, приклад використання"
          maxLength={LIMITS.notes}
        />
        {/* Reading: the header's link buttons open the links. */}
        <OptionalFields
          fields={[
            {
              id: 'install',
              label: 'Команда встановлення',
              filled: !!lib.installCmd,
              content: <InstallField lib={lib} save={save} />
            },
            {
              id: 'npm',
              label: 'npm',
              filled: !!lib.npmUrl,
              content: (
                <LinkInput
                  label="npm"
                  value={lib.npmUrl}
                  onSave={(npmUrl) => save({ npmUrl })}
                  maxLength={LIMITS.npmUrl}
                  placeholder="https://npmjs.com/package/…"
                />
              )
            },
            {
              id: 'github',
              label: 'GitHub',
              filled: !!lib.githubUrl,
              content: (
                <LinkInput
                  label="GitHub"
                  value={lib.githubUrl}
                  onSave={(githubUrl) => save({ githubUrl })}
                  maxLength={LIMITS.githubUrl}
                  placeholder="https://github.com/…"
                />
              )
            },
            {
              id: 'docs',
              label: 'Документація',
              filled: !!lib.docsUrl,
              content: (
                <LinkInput
                  label="Документація"
                  value={lib.docsUrl}
                  onSave={(docsUrl) => save({ docsUrl })}
                  maxLength={LIMITS.docsUrl}
                />
              )
            }
          ]}
        />
      </EditorStack>
    </DetailPane>
  )
}
