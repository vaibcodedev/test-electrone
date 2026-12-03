import { type ReactElement, type ReactNode } from 'react'
import type { Currency } from '@shared/domain/crm'
import { cn } from '@/lib/utils'
import { money } from '../../../model/labels'

/** One line of the sum: sign, what it is, the amount and how it was made up under it. */
export function Line({
  sign,
  label,
  value,
  base,
  detail,
  edit,
  total
}: {
  sign: '+' | '−' | '='
  label: string
  value: number
  base: Currency
  detail?: ReactNode
  edit?: ReactNode
  total?: boolean
}): ReactElement {
  return (
    <li
      className={cn(
        'grid grid-cols-[1.25rem_minmax(0,1fr)_auto_1.75rem] items-baseline gap-x-2 py-2',
        total && 'border-t border-foreground/12'
      )}
    >
      <span aria-hidden className="text-body text-muted-foreground tabular-nums">
        {sign}
      </span>
      <span className={cn('text-body', total ? 'font-semibold' : 'font-medium')}>{label}</span>
      <span className={cn('text-right text-body tabular-nums', total && 'font-semibold')}>
        {money(sign === '=' ? value : Math.abs(value), base)}
      </span>
      <span className="self-center">{edit}</span>
      {detail && (
        <div className="col-start-2 col-end-4 mt-0.5 text-caption leading-relaxed text-muted-foreground wrap-anywhere">
          {detail}
        </div>
      )}
    </li>
  )
}
