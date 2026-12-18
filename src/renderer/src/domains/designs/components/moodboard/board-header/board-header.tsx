import { useId, type CSSProperties, type ReactElement, type Ref } from 'react'
import type { MoodboardDetails } from '@shared/domain/designs'
import { Field } from '@/components/common/form/field'
import { InlineTitle } from '@/components/common/record/inline-title'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { TagPicker } from '@/components/common/record/tags'
import { Textarea } from '@/components/ui/textarea'
import type { BoardFields } from '../../../hooks/use-board-fields'
import { MOODBOARD_LIMITS as LIMITS } from '../../../model/limits'

/**
 * The board's title, description and tags; it saves itself (saveModel 'auto'), an empty description folds into
 * «+ Опис» (layout B).
 */
export function BoardHeader({
  ref,
  style,
  fields,
  tags
}: {
  ref: Ref<HTMLElement>
  style: CSSProperties
  fields: BoardFields
  tags: MoodboardDetails['tags']
}): ReactElement {
  const descriptionId = useId()
  const { title, setTitle, description, setDescription, save, stored } = fields
  return (
    <header ref={ref} className="flex min-w-0 flex-col gap-3 pr-4 pb-3" style={style}>
      <InlineTitle
        value={title}
        onChange={setTitle}
        maxLength={LIMITS.title}
        className="text-title"
      />
      <OptionalFields
        fields={[
          {
            id: 'description',
            label: 'Опис',
            filled: !!stored.description.trim(),
            content: (
              <Field label="Опис" htmlFor={descriptionId}>
                <Textarea
                  id={descriptionId}
                  value={description}
                  maxLength={LIMITS.description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Напр.: темні дашборди для CRM"
                  className="min-h-0"
                />
              </Field>
            )
          }
        ]}
      />
      <TagPicker value={tags} onChange={(tagIds) => save({ tagIds })} />
    </header>
  )
}
