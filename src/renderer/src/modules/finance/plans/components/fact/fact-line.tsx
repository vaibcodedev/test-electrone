import { type ReactElement } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { fmtDay } from '@/lib/format/format'
import { IconAction } from '@/components/common/actions/icon-action'
import { Confirm } from '@/components/common/feedback/confirm'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { financeRowMenu } from '../../../model/menu'
import { money } from '../../model/labels'
import { type FactRow } from '../../model/types'

export function FactLine({
  row,
  onEdit,
  onRemove
}: {
  row: FactRow
  onEdit?: () => void
  onRemove?: () => void
}): ReactElement {
  const remove = row.contribution
    ? {
        title: 'Видалити внесок?',
        description: 'План перерахується без нього. Відновити не можна.',
        confirmLabel: 'Видалити'
      }
    : {
        title: 'Видалити платіж з історії боргу?',
        description: 'Залишок боргу й план перерахуються. Відновити не можна.',
        confirmLabel: 'Видалити'
      }
  const details = [
    row.detail,
    row.inSaved ? 'уже входить в «Уже відкладено» — змінюйте саме поле' : null
  ].filter(Boolean)
  const line = (
    <li className="flex items-start gap-3 rounded-2xl px-3 py-2 hover:bg-(--tile-hover)">
      <div className="min-w-0 flex-1 wrap-anywhere">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-body font-medium">{row.title}</span>
          <span className="text-caption text-muted-foreground tabular-nums">{fmtDay(row.at)}</span>
        </div>
        {!!details.length && (
          <div className="line-clamp-2 text-caption text-muted-foreground">
            {details.join(' · ')}
          </div>
        )}
      </div>
      <span className="shrink-0 text-body font-medium tabular-nums">
        {money(row.amount, row.currency)}
      </span>
      <div className="flex shrink-0">
        {onEdit && (
          <IconAction label="Змінити" onClick={onEdit}>
            <Pencil />
          </IconAction>
        )}
        {onRemove && (
          <Confirm {...remove} onConfirm={onRemove}>
            <IconAction
              label={row.contribution ? 'Видалити внесок' : 'Видалити платіж'}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </IconAction>
          </Confirm>
        )}
      </div>
    </li>
  )
  // Right click: the row's own actions (a debt in the trash has none).
  return onEdit && onRemove ? (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={{ title: row.title }}
      ctx={{ onEdit, onRemove, removeConfirm: remove }}
    >
      {line}
    </RecordMenu>
  ) : (
    line
  )
}
