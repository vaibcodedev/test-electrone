import type { ReactElement } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Fact } from '../../model/types'

/** A value this short sits beside another one; longer ones and links take the whole row. */
const SHORT = 18

const wide = (f: Fact): boolean => !!f.href || f.value.length > SHORT

/**
 * The fields of a record as Vault shows them while reading: a label, the value under it (docs/design-system.md §8
 * «Підпис → значення»). Short values go two in a row; a status is a badge; a link opens outside the app.
 */
export function FactList({ rows, label }: { rows: Fact[]; label?: string }): ReactElement {
  return (
    <section className="flex flex-col gap-3">
      {label && (
        <h2 className="text-caption leading-snug font-semibold text-muted-foreground">{label}</h2>
      )}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-4">
        {rows.map((row) => (
          <div
            key={row.label}
            className={cn('flex min-w-0 flex-col gap-1.5', wide(row) && 'col-span-2')}
          >
            <dt className="text-caption text-muted-foreground">{row.label}</dt>
            <dd className="selectable text-body wrap-anywhere">
              {row.href ? (
                // A 44px target that keeps the row as tight as text (the margin gives the height back).
                <Button
                  asChild
                  variant="link"
                  className="-my-3 min-h-11 justify-start text-left whitespace-normal"
                >
                  <a href={row.href} target="_blank" rel="noopener noreferrer">
                    <span className="wrap-anywhere">{row.value}</span>
                    <ArrowUpRight aria-hidden className="text-muted-foreground" />
                  </a>
                </Button>
              ) : row.tone ? (
                <Badge variant={row.tone}>{row.value}</Badge>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
