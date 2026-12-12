import type { ReactElement } from 'react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

/** The switches of a regular payment's form: whose money, how essential, and (when editing) whether it is active. */
export function SubscriptionSwitches({
  id,
  ownExpense,
  onOwnExpense,
  essential,
  onEssential,
  active,
  onActive
}: {
  id: string
  ownExpense: boolean
  onOwnExpense: (v: boolean) => void
  essential: boolean
  onEssential: (v: boolean) => void
  /** Only when editing: a new one switched off would vanish from the list right after «додано». */
  active?: boolean
  onActive: (v: boolean) => void
}): ReactElement {
  return (
    <>
      <div className="flex items-start gap-3">
        <Switch
          id={`${id}-own`}
          checked={ownExpense}
          onCheckedChange={onOwnExpense}
          aria-describedby={`${id}-own-hint`}
        />
        <div className="flex flex-col gap-0.5">
          <Label htmlFor={`${id}-own`} className="text-body text-foreground">
            Враховувати в моїх витратах
          </Label>
          <p id={`${id}-own-hint`} className="text-caption text-muted-foreground">
            Вимкніть, якщо платить клієнт: платіж лишиться в списку й календарі, але не в сумах. Діє
            на наступні позначки «Оплачено» — уже позначені місяці не змінюються.
          </p>
        </div>
      </div>
      <div className="flex items-start gap-3">
        <Switch
          id={`${id}-essential`}
          checked={essential}
          onCheckedChange={onEssential}
          aria-describedby={`${id}-essential-hint`}
        />
        <div className="flex flex-col gap-0.5">
          <Label htmlFor={`${id}-essential`} className="text-body text-foreground">
            Обов’язковий
          </Label>
          <p id={`${id}-essential-hint`} className="text-caption text-muted-foreground">
            Оренда, комуналка, телефон. Вимкніть для того, без чого можна обійтися, — його буде
            видно як «можна скоротити».
          </p>
        </div>
      </div>
      {/* Only when editing: a new one switched off would vanish from the list right after «додано». */}
      {active !== undefined && (
        <div className="flex items-center gap-3">
          <Switch id={`${id}-active`} checked={active} onCheckedChange={onActive} />
          <Label htmlFor={`${id}-active`} className="text-body text-foreground">
            Активний — показувати в списку місяця
          </Label>
        </div>
      )}
    </>
  )
}
