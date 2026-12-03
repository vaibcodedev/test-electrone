import { useId, type CSSProperties, type ReactElement, type Ref } from 'react'
import type { MoodboardDetails } from '@shared/domain/designs'
import { Field } from '@/components/common/form/field'
import { InlineTitle } from '@/components/common/record/inline-title'
import { TagPicker } from '@/components/common/record/tags'
import { Textarea } from '@/components/ui/textarea'
import type { BoardFields } from '../../../hooks/use-board-fields'
import { MOODBOARD_LIMITS as LIMITS } from '../../../model/limits'

/** The board's title, description (a field while editing, plain text while reading) and tags. */
export function BoardHeader({
  ref,
  style,
  fields,
  editing,
  tags
}: {
  ref: Ref<HTMLElement>
  style: CSSProperties
  fields: BoardFields
  editing: boolean
  tags: MoodboardDetails['tags']
}): ReactElement {
  const descriptionId = useId()
  const { title, setTitle, description, setDescription, save } = fields
  return (
    <header ref={ref} className="flex min-w-0 flex-col gap-3 pr-4 pb-3" style={style}>
      <InlineTitle
        value={title}
        onChange={setTitle}
        maxLength={LIMITS.title}
        className="text-title"
      />
      {editing ? (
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
      ) : (
        description && (
          <p className="text-body whitespace-pre-line text-muted-foreground wrap-anywhere">
            {description}
          </p>
        )
      )}
      <TagPicker value={tags} onChange={(tagIds) => save({ tagIds })} />
    </header>
  )
}
