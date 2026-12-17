import type { ReactElement } from 'react'
import { redFlagInputSchema, type RedFlag, type RedFlagPatch } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { limitsOf } from '@/lib/form/limits'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { PropertyRow } from '@/components/common/record/property-row'
import { AutoMarkdown, AutoTitle, EditorStack } from '@/components/common/editor/autosave'
import { SeverityField } from './severity-field'

const FLAG_L = limitsOf(redFlagInputSchema)

/** A red flag in the pane: title, «Як розпізнати», «Що робити»; severity as a chip, tags in the aside. */
export function RedFlagDetail({
  flag,
  onClose
}: {
  flag: RedFlag
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('redflags', 'update')
  const remove = useApiMutation('redflags', 'remove', {
    successMessage: 'Прапорець переміщено в кошик',
    trashUndo: 'redflag'
  })
  const save = (patch: RedFlagPatch): void => update.mutate({ id: flag.id, patch })
  const entity = { type: 'redflag' as const, id: flag.id }

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(flag.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      aside={
        <EntityAside
          entity={entity}
          tags={flag.tags}
          onTagsChange={(tagIds) => save({ tagIds })}
          createdAt={flag.createdAt}
          updatedAt={flag.updatedAt}
          files={false}
        />
      }
    >
      <EditorStack>
        <AutoTitle
          value={flag.title}
          onSave={(title) => save({ title })}
          maxLength={FLAG_L.title}
          placeholder="Червоний прапорець"
        />
        {/* Layout B: the severity as a chip under the title, the two texts at full width under it. */}
        <PropertyRow>
          <SeverityField severity={flag.severity} onChange={(severity) => save({ severity })} />
        </PropertyRow>
        <AutoMarkdown
          label="Як розпізнати"
          value={flag.signs}
          onSave={(signs) => save({ signs })}
          placeholder="Ознаки в описі вакансії, профілі чи листуванні"
          maxLength={FLAG_L.signs}
          minHeight="120px"
        />
        <AutoMarkdown
          label="Що робити"
          value={flag.action}
          onSave={(action) => save({ action })}
          placeholder="Пропустити, поставити питання, підняти ціну…"
          maxLength={FLAG_L.action}
          minHeight="120px"
        />
      </EditorStack>
    </DetailPane>
  )
}
