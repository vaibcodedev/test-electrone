import type { ReactElement } from 'react'
import type { EntityRef, Tag } from '@shared/domain/common'
import { cn } from '@/lib/utils'
import { useTagSuggestions } from '@/hooks/record/use-tag-suggestions'
import { useReadOnly } from './detail-mode-context'
import { SectionLabel } from './section-label'
import { SuggestTagsButton } from './suggest-tags-button'
import { TagSuggestionChips } from './tag-suggestion-chips'
import { TagPicker } from './tag-picker'

// The tag blocks have a file each; screens import them from here.
export { TagDot } from './tag-dot'
export { TagChip } from './tag-chip'
export { TagList } from './tag-list'
export { TagPicker } from './tag-picker'
export { TagFilter } from './tag-filter'

/**
 * «Мітки» section of a record column; while reading, a record without tags shows no section at all. With
 * `entity` and AI set up, editing adds «Запропонувати мітки» (see suggest-tags-button and tag-suggestion-chips).
 */
export function TagsSection({
  value,
  onChange,
  entity,
  className
}: {
  value: Tag[]
  onChange: (tagIds: string[]) => void
  /** The record the tags belong to: AI reads its text to suggest tags. */
  entity?: EntityRef
  /** Spacing from the section above (a sheet's mt-5); the empty-in-view rule stays the component's own. */
  className?: string
}): ReactElement | null {
  const viewMode = useReadOnly()
  const suggestions = useTagSuggestions(entity, value, onChange, !viewMode)
  if (viewMode && !value.length) return null
  return (
    <section className={cn('flex flex-col gap-2', className)}>
      <SectionLabel action={<SuggestTagsButton state={suggestions} />}>Мітки</SectionLabel>
      <TagPicker value={value} onChange={onChange} />
      <TagSuggestionChips state={suggestions} />
    </section>
  )
}
