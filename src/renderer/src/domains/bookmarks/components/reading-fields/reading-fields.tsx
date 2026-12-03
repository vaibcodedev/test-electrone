import { useId, type ReactElement } from 'react'
import {
  BOOKMARK_STATUSES,
  type Bookmark,
  type BookmarkPatch,
  type BookmarkStatus
} from '@shared/domain/bookmarks'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Field } from '@/components/common/form/field'
import { Segmented } from '@/components/common/form/segmented'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { STATUS_LABEL } from '../../model/labels'
import { ProgressAndRating } from '../progress-and-rating'

/**
 * «У читанні»: status, progress and rating exist only for bookmarks being read. Editing — the switch (off keeps the
 * values, on brings them back) and, when on, the fields; reading — the fields of a bookmark in reading, nothing
 * for a plain link («Додати до читання» is in the header).
 */
export function ReadingFields({
  item,
  onSave
}: {
  item: Pick<Bookmark, 'reading' | 'status' | 'progress' | 'rating'>
  onSave: (patch: BookmarkPatch) => void
}): ReactElement | null {
  const readOnly = useReadOnly()
  const id = useId()
  if (readOnly && !item.reading) return null
  return (
    <>
      {!readOnly && (
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-surface px-4 py-2.5">
          <div className="flex min-w-0 flex-col">
            <Label htmlFor={id} className="text-body text-foreground">
              У читанні
            </Label>
            <span className="text-caption text-muted-foreground">
              Статус, прогрес і оцінка — для того, що читаєте чи дивитеся
            </span>
          </div>
          <Switch
            id={id}
            data-reading-switch
            checked={item.reading}
            onCheckedChange={(reading) => onSave({ reading })}
          />
        </div>
      )}
      {item.reading && (
        <>
          <Field label="Статус">
            <Segmented<BookmarkStatus>
              options={BOOKMARK_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
              value={item.status}
              onChange={(status) => onSave({ status })}
            />
          </Field>
          <ProgressAndRating item={item} onSave={onSave} />
        </>
      )}
    </>
  )
}
