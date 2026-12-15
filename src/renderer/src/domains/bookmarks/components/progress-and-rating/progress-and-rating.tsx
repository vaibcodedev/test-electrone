import type { ReactElement } from 'react'
import type { Bookmark, BookmarkPatch } from '@shared/domain/bookmarks'
import { Progress } from '@/components/ui/progress'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { StarRating } from '@/components/common/form/star-rating'
import { ProgressSlider } from '../progress-slider'

/**
 * Progress and rating. Editing: slider and stars. Reading: a bar with «Готово N%» and static stars; a value
 * that isn't there yet (0) is not shown, and neither is the row when both are empty.
 */
export function ProgressAndRating({
  item,
  onSave
}: {
  item: Pick<Bookmark, 'progress' | 'rating' | 'status'>
  onSave: (patch: BookmarkPatch) => void
}): ReactElement | null {
  const readOnly = useReadOnly()
  if (readOnly) {
    if (!item.progress && !item.rating) return null
    return (
      <FieldRow className="gap-x-6">
        {item.progress > 0 && (
          <Field label="Прогрес">
            {/* As high as «Готово N%» from its capitals to its baseline: the row starts where any value under a
                label does, the bar sits on the middle of the letters (docs/design-system.md §8). */}
            <div className="flex items-center gap-3">
              <Progress value={item.progress} aria-label="Прогрес" className="h-1.5 flex-1" />
              <span className="shrink-0 text-caption text-muted-foreground tabular-nums [text-box:trim-both_cap_alphabetic]">
                Готово {item.progress}%
              </span>
            </div>
          </Field>
        )}
        {item.rating > 0 && (
          <Field label="Оцінка">
            <div className="flex items-center">
              <StarRating value={item.rating} onChange={(rating) => onSave({ rating })} />
            </div>
          </Field>
        )}
      </FieldRow>
    )
  }
  return (
    <FieldRow className="gap-x-6">
      <Field label="Прогрес">
        <ProgressSlider
          value={item.progress}
          onSave={(progress) =>
            onSave(
              progress > 0 && item.status === 'queue'
                ? { progress, status: 'in_progress' }
                : { progress }
            )
          }
        />
      </Field>
      <Field label="Оцінка">
        <StarRating value={item.rating} onChange={(rating) => onSave({ rating })} />
      </Field>
    </FieldRow>
  )
}
