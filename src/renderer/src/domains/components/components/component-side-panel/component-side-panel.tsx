import type { ReactElement } from 'react'
import type { ComponentPatch, UiComponent } from '@shared/domain/components'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Field } from '@/components/common/form/field'
import { EntityAside } from '@/components/common/record/entity-aside'
import { LinkInput } from '@/components/common/form/link-input'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { LIMITS } from '../../model/constants'
import { CoverField } from '../cover-field'

/** Description and source link (folded into «+ Опис» / «+ Джерело» while empty), cover, tags and links. */
export function ComponentSidePanel({
  item,
  save
}: {
  item: UiComponent
  save: (patch: ComponentPatch) => void
}): ReactElement {
  const [description, setDescription] = useAutosave(item.description, (description) =>
    save({ description })
  )
  return (
    <Card className="w-70 shrink-0 gap-6 overflow-y-auto px-4 py-4 @max-3xl:w-full @max-3xl:overflow-visible">
      <div className="flex flex-col gap-4">
        <OptionalFields
          fields={[
            {
              id: 'description',
              label: 'Опис',
              filled: !!item.description.trim(),
              content: (
                <Field label="Опис" count={{ length: description.length, max: LIMITS.description }}>
                  <Textarea
                    value={description}
                    maxLength={LIMITS.description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Де використовується, які пропси"
                    className="min-h-20 bg-card"
                  />
                </Field>
              )
            },
            {
              id: 'source',
              label: 'Джерело',
              filled: !!item.sourceUrl,
              content: (
                <LinkInput
                  label="Джерело"
                  value={item.sourceUrl}
                  onSave={(sourceUrl) => save({ sourceUrl })}
                  maxLength={LIMITS.sourceUrl}
                  openLabel="Відкрити джерело"
                />
              )
            }
          ]}
        />
      </div>
      <CoverField item={item} />
      <EntityAside
        entity={{ type: 'component', id: item.id }}
        tags={item.tags}
        onTagsChange={(tagIds) => save({ tagIds })}
        createdAt={item.createdAt}
        updatedAt={item.updatedAt}
        files={false}
      />
    </Card>
  )
}
