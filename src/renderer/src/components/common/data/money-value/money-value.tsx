import type { ReactElement } from 'react'
import type { MoneyByCurrency } from '@shared/domain/finance'
import { COMPACT_FROM, fmtMoney, fmtMoneyCompact, fmtMoneyShort } from '@/lib/format/format'
import { moneyEntries } from '@/lib/format/money'
import { cn } from '@/lib/utils'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Never wider than its tile: a narrow tile breaks the line before the currency («100 млн» / «USD», never inside
 * the number), and only a number wider than the tile itself ends with «…» (the exact amount is in the tooltip).
 * overflow-x: clip cuts only sideways — `truncate` (overflow: hidden) also cut the comma tail and «р» below 1em.
 */
const FIT = 'inline-block max-w-full overflow-x-clip text-ellipsis align-bottom tabular-nums'

/** «100 млн USD» → [«100 млн», «USD»]: the last word, when it has no digits, is the currency. */
function splitCurrency(text: string): [string, string] | null {
  const at = text.search(/\s\S+$/)
  if (at <= 0) return null
  const currency = text.slice(at + 1)
  return /\d/.test(currency) ? null : [text.slice(0, at), currency]
}

/** The amount and the currency as two unbreakable parts with one breakable space between them. */
function Amount({ text }: { text: string }): ReactElement {
  const parts = splitCurrency(text)
  if (!parts) return <span className="whitespace-nowrap">{text}</span>
  return (
    <>
      <span className="whitespace-nowrap">{parts[0]}</span>{' '}
      <span className="whitespace-nowrap">{parts[1]}</span>
    </>
  )
}

/**
 * A money amount for stat tiles: a whole sum goes without «,00» («600 USD», as the rows beside it), big sums are
 * shortened («55 млн USD») so they never overflow the tile; the exact amount is in the tooltip. Kopecks are never
 * rounded away: these are the sums of the books. `full` — keep «,00» where the page around writes it so (a
 * project's money over its table of payments).
 * docs/design-system.md → Числа в тексте.
 */
export function MoneyValue({
  amount,
  currency,
  sign = false,
  full = false
}: {
  amount: number
  currency: string
  sign?: boolean
  full?: boolean
}): ReactElement {
  const prefix = sign && amount > 0 ? '+' : ''
  const bare = !full && Number.isInteger(amount)
  const short = `${prefix}${(bare ? fmtMoneyShort : fmtMoneyCompact)(amount, currency)}`
  // title: the exact sum; a narrow tile may also cut «12 400 U…»; no tabIndex, so it is safe inside a clickable row too.
  if (Math.abs(amount) < COMPACT_FROM)
    return (
      <span className={FIT} title={`${prefix}${fmtMoney(amount, currency)}`}>
        <Amount text={short} />
      </span>
    )
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* Focusable with a full label: the exact amount reaches keyboard and screen-reader users too. */}
        <span
          tabIndex={0}
          aria-label={`${prefix}${fmtMoney(amount, currency)}`}
          className={cn(
            FIT,
            'cursor-help rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring'
          )}
        >
          <Amount text={short} />
        </span>
      </TooltipTrigger>
      <TooltipContent>{`${prefix}${fmtMoney(amount, currency)}`}</TooltipContent>
    </Tooltip>
  )
}

type MoneyLinesProps = {
  value: MoneyByCurrency | undefined
  className?: string
  sign?: boolean
  /** As MoneyValue's. */
  full?: boolean
  /** Background of the tile: on `ink` the empty phrase is `text-ink-muted`. */
  tone?: 'surface' | 'ink'
} & (
  | {
      /**
       * Stat tiles: big sums shortened («55 млн USD», exact amount in a tooltip). A tile without data
       * says so in words («ще немає виплат»), never «—», so the phrase is required here.
       */
      compact: true
      emptyLabel: string
    }
  | { compact?: false; emptyLabel?: string }
)

/** Money per currency, one line each (we never convert between currencies). */
export function MoneyLines({
  value,
  className,
  emptyLabel = '—',
  sign = false,
  compact = false,
  full = false,
  tone = 'surface'
}: MoneyLinesProps): ReactElement {
  const entries = moneyEntries(value)
  if (!entries.length)
    return (
      // The phrase of a compact tile wins over the caller's number classes (text-headline, colour): it is
      // a sentence, not a sum.
      <span
        className={
          compact
            ? cn(
                className,
                'font-sans text-body font-normal tracking-normal',
                tone === 'ink' ? 'text-ink-muted' : 'text-muted-foreground'
              )
            : className
        }
      >
        {emptyLabel}
      </span>
    )
  return (
    <span className={cn('flex min-w-0 flex-col', className)}>
      {entries.map(([c, v]) =>
        compact ? (
          <MoneyValue key={c} amount={v} currency={c} sign={sign} full={full} />
        ) : (
          <span key={c} className="tabular-nums">
            {sign && v > 0 ? '+' : ''}
            {fmtMoney(v, c)}
          </span>
        )
      )}
    </span>
  )
}
