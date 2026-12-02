import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { CircleAlert } from 'lucide-react'
import { type Plan, type PlanContext } from '@shared/domain/plans'
import type { PlanForecast, PlanOptions, PlanResult } from '@shared/domain/plan-engine'
import { ProgressLine } from '@/components/common/data/progress-line'
import { Button } from '@/components/ui/button'
import { monthLabel } from '@/lib/format/month'
import { InHandPopover } from './how-counted/in-hand-popover'
import { money } from '../model/labels'
import { verdict } from '../model/verdict'

export function Verdict({
  p,
  r,
  f,
  ctx,
  o,
  blocker
}: {
  p: Plan
  r: PlanResult
  f: PlanForecast
  ctx: PlanContext
  o: PlanOptions | null
  /** A plan above it that doesn't fit either: after its deadline it takes everything free until it is reached. */
  blocker: string | null
}): ReactElement {
  const navigate = useNavigate()
  const v = verdict(p, r, f, o)
  const showProgress =
    p.kind !== 'payoff' && r.target > 0 && (r.status === 'fits' || r.status === 'short')
  return (
    <div
      className="flex flex-col gap-3 rounded-3xl bg-ink p-5 text-ink-foreground"
      data-plan-verdict={r.status}
    >
      <span className="text-lead font-medium text-balance">{v.title}</span>
      {v.big && (
        <span className="font-display text-headline leading-tight tabular-nums wrap-anywhere">
          {v.big}
        </span>
      )}
      {v.caption && (
        <p className="text-body leading-relaxed text-ink-muted wrap-anywhere">{v.caption}</p>
      )}
      {r.status === 'needs-terms' && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {f.missingTerms.map((d) => (
            <Button
              key={d.id}
              variant="link"
              className="text-body whitespace-normal text-ink-foreground"
              onClick={() => navigate(`/finance/debts?open=${d.id}`)}
            >
              {`Відкрити «${d.title}»`}
            </Button>
          ))}
        </div>
      )}
      {showProgress && (
        <ProgressLine
          tone="ink"
          continuous
          value={Math.min(r.byDeadline, r.target)}
          total={r.target}
          label={`До терміну: ${money(Math.min(r.byDeadline, r.target), r.currency)} з ${money(r.target, r.currency)}`}
        />
      )}
      {f.deficit &&
        (f.deficit.month === ctx.month && !f.inHand.length ? (
          // The current month is short of what is still to come in, and money in hand wasn't said: it may well be there.
          <p className="flex items-start gap-2 text-caption text-ink-foreground">
            <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {`${monthLabel(f.deficit.month)}: до кінця місяця треба оплатити й витратити на ${money(f.deficit.amount, f.base)} більше, ніж ще надійде. Якщо ці гроші вже є, вкажіть `}
              <InHandPopover
                f={f}
                ctx={ctx}
                trigger={
                  <Button
                    variant="link"
                    className="text-caption whitespace-normal text-ink-foreground"
                  >
                    гроші на витрати до кінця місяця
                  </Button>
                }
              />
              {' — інакше нестачу покриють наступні місяці, а плани отримають лише решту.'}
            </span>
          </p>
        ) : (
          <p className="flex items-start gap-2 text-caption text-ink-foreground">
            <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {`${monthLabel(f.deficit.month)}: обов’язкові витрати більші за дохід на ${money(f.deficit.amount, f.base)}. Гроші на неї відкладаються заздалегідь або покриваються наступними місяцями — плани отримують лише решту.`}
          </p>
        ))}
      {blocker && (
        <p className="flex items-start gap-2 text-caption text-ink-foreground wrap-anywhere">
          <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {`План «${blocker}» вище за пріоритетом теж не встигає: після свого терміну він забирає всі вільні гроші, поки не набере своє. Змініть його або пріоритет.`}
        </p>
      )}
      {f.growing.length > 0 && (
        <p className="flex items-start gap-2 text-caption text-ink-foreground wrap-anywhere">
          <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          {`Борг росте: ${f.growing.map((d) => `«${d.title}»`).join(', ')} — обов’язковий платіж не покриває відсотки.`}
        </p>
      )}
    </div>
  )
}
