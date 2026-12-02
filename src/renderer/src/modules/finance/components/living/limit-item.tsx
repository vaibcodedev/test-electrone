import { type ReactElement } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { type LivingRow } from '@shared/domain/finance'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { Item, ItemActions, ItemContent, ItemTitle } from '@/components/ui/item'
import { RecordMenu } from '@/features/record-menu/record-menu'
import { CATEGORY_LABEL } from '../../model/money'
import { financeRowMenu } from '../../model/menu'
import { LimitTitle } from './limit-title'
import { LimitProgress } from './limit-progress'
import { OtherCurrencies } from './other-currencies'

const removeText = (r: LivingRow): string =>
  `Ліміт «${CATEGORY_LABEL[r.category]}» у ${r.currency} буде видалено. Записані витрати залишаться.`

export function LimitItem({
  row: r,
  onEdit,
  onRemove
}: {
  row: LivingRow
  onEdit: () => void
  onRemove: () => void
}): ReactElement {
  const label = CATEGORY_LABEL[r.category]
  return (
    <RecordMenu
      asChild
      def={financeRowMenu}
      record={{ title: label }}
      ctx={{
        onEdit,
        onRemove,
        removeConfirm: {
          title: `Видалити ліміт «${label}»?`,
          description: removeText(r),
          confirmLabel: 'Видалити'
        }
      }}
    >
      <Item
        variant="muted"
        size="sm"
        className="items-start"
        data-over={r.spent > r.limit || undefined}
      >
        <ItemContent className="min-w-0 gap-2">
          <ItemTitle className="w-full">
            <LimitTitle row={r} className="w-full" />
          </ItemTitle>
          <LimitProgress row={r} />
          <OtherCurrencies row={r} />
        </ItemContent>
        <ItemActions className="-mt-1 -mr-1">
          <IconAction label={`Змінити ліміт «${label}»`} onClick={onEdit}>
            <Pencil />
          </IconAction>
          <Confirm
            title={`Видалити ліміт «${label}»?`}
            description={removeText(r)}
            onConfirm={onRemove}
          >
            <IconAction
              label={`Видалити ліміт «${label}»`}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 />
            </IconAction>
          </Confirm>
        </ItemActions>
      </Item>
    </RecordMenu>
  )
}
