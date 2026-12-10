import type { ReactElement } from 'react'
import { RefreshCw } from 'lucide-react'
import { fmtDateTime, plural } from '@/lib/format/format'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { BrandMark } from '@/components/common/brand-mark'

/**
 * The lime card at the top of the home screen — Vault's «Ваша база» card in the sidebar, notch and all: the round
 * button in the notch refreshes the copy, the card says how fresh it is and how much it holds.
 */
export function HomeHero({
  createdAt,
  records,
  sections,
  syncing,
  onRefresh
}: {
  /** When Vault built the copy; null — nothing published yet. */
  createdAt: number | null
  records: number
  sections: number
  syncing: boolean
  onRefresh: () => void
}): ReactElement {
  return (
    <section className="notch-card bg-lime px-5 pt-4 pb-5 text-lime-foreground">
      <div className="notch">
        {/* While it refreshes the button stays focusable (aria-disabled) and its arrows turn (docs/design-system.md §5). */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              className="bg-card"
              aria-label="Оновити"
              aria-disabled={syncing}
              onClick={() => !syncing && onRefresh()}
            >
              <RefreshCw className={syncing ? 'motion-safe:animate-spin' : undefined} />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Оновити</TooltipContent>
        </Tooltip>
      </div>
      <div className="flex items-center gap-3 pr-14">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lime-foreground text-lime">
          <BrandMark className="size-6" />
        </span>
        <div className="flex min-w-0 flex-col">
          <p className="text-body font-semibold">Vault</p>
          <p className="text-caption">
            {syncing
              ? 'Оновлюю…'
              : createdAt
                ? `Станом на ${fmtDateTime(createdAt)}`
                : 'Ще без даних'}
          </p>
        </div>
      </div>
      <h1 className="mt-5 font-display text-headline">Ваша база</h1>
      {createdAt !== null && (
        <p className="mt-1 text-caption">
          {records} {plural(records, ['запис', 'записи', 'записів'])} у {sections}{' '}
          {plural(sections, ['розділі', 'розділах', 'розділах'])}
        </p>
      )}
    </section>
  )
}
