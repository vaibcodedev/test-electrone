import type { ReactElement } from 'react'
import { TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Figure } from '../../model/types'

/**
 * Static numbers: no fill, a thin outline — flatter than the record cards (filled, with a chevron), so on a phone,
 * without hover, nothing here looks like it opens.
 */
const FLAT = 'inset-ring inset-ring-border'

const TONE = {
  /** The section's totals: the first tile is ink, like the first money tile of a Vault page. */
  summary: {
    box: FLAT,
    first: 'bg-ink text-ink-foreground',
    value: 'font-display text-stat-sm'
  },
  /** Inside a record on paper. */
  record: { box: FLAT, first: '', value: 'font-display text-stat-sm' },
  /** Inside a card (surface): the paper tiles of a client's or a debt's card. */
  card: { box: 'bg-card', first: '', value: 'text-lead font-semibold' }
} as const

/**
 * Numbers in tiles, two in a row (docs/design-system.md §10): label, the number, one line of detail. Several currencies
 * stay in one value («12 500 грн · 300 EUR») and wrap at their separators; an odd last tile takes the whole row.
 */
export function FigureTiles({
  items,
  tone = 'record',
  label
}: {
  items: Figure[]
  tone?: keyof typeof TONE
  label?: string
}): ReactElement {
  const t = TONE[tone]
  const small = tone === 'card'
  return (
    <section className="flex flex-col gap-2">
      {label && (
        <h2 className="text-caption leading-snug font-semibold text-muted-foreground">{label}</h2>
      )}
      <dl className={cn('grid grid-cols-2', small ? 'gap-1.5' : 'gap-2')}>
        {items.map((f, i) => {
          const ink = i === 0 && !!t.first
          return (
            <div
              key={f.label}
              className={cn(
                'flex min-w-0 flex-col',
                small ? 'gap-0.5 rounded-2xl px-3 py-2.5' : 'gap-1 rounded-3xl px-4 py-3.5',
                ink ? t.first : t.box,
                items.length % 2 === 1 && i === items.length - 1 && 'col-span-2'
              )}
            >
              <dt
                className={cn(
                  'flex items-start gap-1 text-caption',
                  f.warn
                    ? ink
                      ? 'text-ink-foreground'
                      : 'text-warn'
                    : ink
                      ? 'text-ink-muted'
                      : 'text-muted-foreground'
                )}
              >
                {f.warn && <TriangleAlert aria-hidden className="size-4 shrink-0" />}
                <span className="min-w-0 wrap-break-word">{f.label}</span>
              </dt>
              {f.value.split(' · ').map((part, k) =>
                k === 0 ? (
                  <dd key={k} className={cn('tabular-nums wrap-break-word', t.value)}>
                    {part}
                  </dd>
                ) : (
                  // Another currency: under the main one, smaller, never added to it.
                  <dd key={k} className="text-body font-medium tabular-nums wrap-break-word">
                    + {part}
                  </dd>
                )
              )}
              {f.hint && (
                <dd
                  className={cn(
                    'line-clamp-3 text-caption wrap-break-word',
                    ink ? 'text-ink-muted' : 'text-muted-foreground'
                  )}
                >
                  {f.hint}
                </dd>
              )}
            </div>
          )
        })}
      </dl>
    </section>
  )
}
