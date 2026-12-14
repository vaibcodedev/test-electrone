import { useState, type ReactElement } from 'react'
import type { BoardColumn } from '@shared/domain/boards'
import { useApiMutation } from '@/api/query'
import { FormDialog } from '@/components/common/form/form-dialog'
import { freshOnOpen } from '@/components/common/form/fresh-on-open'
import { NumberField } from '@/components/common/form/number-field'
import { WIP_RANGE } from '../../../model/constants'

/** «Ліміт карток» of a column: a whole number or empty — no limit. Opens with the current one (freshOnOpen). */
function ColumnLimitForm({
  column,
  open,
  onOpenChange
}: {
  column: BoardColumn
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const [limit, setLimit] = useState<number | null>(column.wipLimit)
  const update = useApiMutation('boards', 'updateColumn', {
    successMessage: limit === null ? 'Ліміт прибрано' : 'Ліміт збережено',
    onSuccess: () => onOpenChange(false)
  })
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Ліміт карток у «${column.title}»`}
      description="Коли карток стане більше, колонка підсвітиться. Переносити картки ліміт не заважає."
      submitLabel="Зберегти"
      pending={update.isPending}
      values={{ limit }}
      onSubmit={() => update.mutate({ id: column.id, patch: { wipLimit: limit } })}
      className="sm:max-w-sm"
    >
      <NumberField
        id="column-wip"
        label="Скільки карток"
        hint="Якщо лишити порожнім — без ліміту."
        autoFocus
        live
        {...WIP_RANGE}
        integer
        value={limit}
        onCommit={setLimit}
        placeholder="Без ліміту"
      />
    </FormDialog>
  )
}

export const ColumnLimitDialog = freshOnOpen(ColumnLimitForm)
