import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { TitleCount } from '@/components/common/data/title-count'
import type { Mark } from '../../model/types'
import { Marks } from '../marks'

/**
 * The heading of a screen inside its panel, like Vault's: a section — the page title with its count beside it; a
 * record — its type and status badges over the record's headline.
 */
export function ScreenHeader({
  title,
  count,
  countForms,
  marks,
  record,
  children
}: {
  title: string
  count?: number
  /** «запис / записи / записів» for the count read out. */
  countForms?: [string, string, string]
  marks?: Mark[]
  /** A record's headline (28px) instead of a page title (36px). */
  record?: boolean
  children?: ReactNode
}): ReactElement {
  return (
    <header className="flex flex-col gap-3">
      {marks && marks.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Marks marks={marks} />
        </div>
      )}
      <h1
        className={cn(
          'selectable font-display wrap-anywhere',
          record ? 'text-headline' : 'text-title'
        )}
      >
        {title}
        {count !== undefined && countForms && <TitleCount n={count} forms={countForms} />}
      </h1>
      {children}
    </header>
  )
}
