import { useId, type ReactElement } from 'react'
import type { Currency } from '@shared/domain/crm'
import { addMonths, type PlanContext } from '@shared/domain/plans'
import type { PlanForecast } from '@shared/domain/plan-engine'
import { NumberField } from '@/components/common/form/number-field'
import { Button } from '@/components/ui/button'
import { monthGen } from '../../../model/labels'
import { CURRENCY_SIGN } from '@/lib/format/money'
import { useSetAssumptions } from '../../../hooks/use-set-assumptions'
import { fromBalances, joinAmounts } from '../../../model/how-counted'
import { SETTINGS_R } from '../../../model/limits'

export function InHandEdit({ f, ctx }: { f: PlanForecast; ctx: PlanContext }): ReactElement {
  const id = useId()
  const save = useSetAssumptions()
  // What is left of them: what was put aside or paid beyond the required since is gone — editing one currency must
  // not bring it back in another.
  const set = f.inHandLeft
  const fill = fromBalances(ctx, f)
  const currencies = [
    ...new Set<Currency>([f.base, ...set.map((h) => h.currency), ...fill.map((h) => h.currency)])
  ]
  const change = (currency: Currency, amount: number | null): void =>
    save.mutate({
      inHand: [
        ...set.filter((h) => h.currency !== currency),
        ...(amount ? [{ currency, amount }] : [])
      ]
    })
  return (
    <>
      <span className="text-body font-medium">Гроші на витрати до кінця місяця</span>
      <p className="text-caption leading-relaxed text-muted-foreground">
        {`Скільки з уже отриманого піде на решту ${monthGen(ctx.month)}: неоплачені платежі, ліміти, платежі за боргами. Ці гроші покривають лише нестачу цього місяця й планам не дістаються. Відкладене на ціль сюди не вписуйте — двічі ті самі гроші не рахуються. Внески в плани й платежі в борги понад обов’язкові, записані після цього, віднімаються самі (з якої б кишені не були): тут — скільки лишилось. З ${monthGen(addMonths(ctx.month, 1))} поле очиститься.`}
      </p>
      {currencies.map((c) => (
        <NumberField
          key={c}
          id={`${id}-${c}`}
          label={c}
          {...SETTINGS_R.margin}
          unit={CURRENCY_SIGN[c]}
          value={set.find((h) => h.currency === c)?.amount ?? null}
          onCommit={(n) => change(c, n)}
        />
      ))}
      {!!fill.length && (
        <div className="flex flex-col items-start gap-1">
          <Button variant="outline" size="xs" onClick={() => save.mutate({ inHand: fill })}>
            {`Узяти зі «Скільки є зараз»: ${joinAmounts(fill)}`}
          </Button>
          <span className="text-caption text-muted-foreground">
            Залишки мінус «Уже відкладено» всіх планів. Лишіть тільки те, що справді піде на цей
            місяць.
          </span>
        </div>
      )}
      {!fill.length && !!ctx.balances.length && (
        <p className="text-caption text-muted-foreground">
          Усе зі «Скільки є зараз» уже вписано в «Уже відкладено» планів.
        </p>
      )}
    </>
  )
}
