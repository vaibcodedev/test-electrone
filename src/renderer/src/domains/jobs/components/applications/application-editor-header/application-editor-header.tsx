import { useId, type ReactElement } from 'react'
import {
  APPLICATION_STATUSES,
  type ApplicationDetails,
  type ApplicationPatch
} from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { useStillCurrent } from '@/hooks/record/use-still-current'
import { Label } from '@/components/ui/label'
import { RecordActions } from '@/components/common/record/record-actions'
import { type DetailMode } from '@/components/common/record/detail-mode-model'
import { Choice } from '@/components/common/form/choice'
import { promptAfterStatusChange } from '../../../model/schedule-stage'
import { APP_STATUS_LABEL } from '../../../model/labels'

/**
 * Sheet header in the order of every record (RecordActions): pins → status (always changeable) → (gap) →
 * trash (asks first: calendar events go too) → «Редагувати» / «Скасувати»·«Зберегти» → ✕.
 */
export function ApplicationEditorHeader({
  application: a,
  mode,
  patch,
  onClose
}: {
  application: ApplicationDetails
  mode: DetailMode
  patch: (p: ApplicationPatch) => void
  onClose: () => void
}): ReactElement {
  // Closes after the request: not if another vacancy was opened meanwhile.
  const stillOpen = useStillCurrent(a.id)
  const remove = useApiMutation('jobs', 'remove', {
    successMessage: 'Вакансію переміщено в кошик',
    trashUndo: 'application',
    onSuccess: () => stillOpen() && onClose()
  })
  const statusId = useId()
  return (
    <RecordActions
      entity={{ type: 'application', id: a.id }}
      mode={mode}
      extra={
        <>
          <Label htmlFor={statusId} className="sr-only">
            Статус вакансії
          </Label>
          <Choice
            id={statusId}
            size="sm"
            value={a.status}
            onChange={(v) => {
              if (!v) return
              patch({ status: v })
              promptAfterStatusChange(a, v)
            }}
            options={APPLICATION_STATUSES.map((s) => ({ value: s, label: APP_STATUS_LABEL[s] }))}
            className="w-44"
          />
        </>
      }
      onDelete={() => remove.mutate(a.id)}
      deleteConfirm={{
        title: 'Видалити вакансію?',
        description: 'Вакансія й пов’язані події календаря підуть у кошик на 30 днів.'
      }}
      onClose={onClose}
      className="border-b border-border px-4 py-2.5"
    />
  )
}
