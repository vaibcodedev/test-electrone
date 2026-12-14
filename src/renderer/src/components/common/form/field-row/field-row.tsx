import type { ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Column templates of a form row: the currency column is one width in every dialog. */
const COLUMNS = {
  /** Two equal fields: category and date, day and month. */
  pair: 'grid-cols-2',
  /** A sum and its currency. */
  money: 'grid-cols-[minmax(0,1fr)_7.5rem]',
  /** Two sums of one currency and the currency (amount, fee). */
  'money-pair': 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_7.5rem]'
} as const

/**
 * Fields side by side in a form. Each `Field` takes three rows of a shared grid (subgrid: label, control, message), so
 * the controls of a row stand on one line even when one label wraps («З них відсотки й комісія (необов’язково)»)
 * and the messages under them start together. A field alone in the row takes all of it (a field shown only for
 * one choice). docs/design-system.md → Форми.
 */
export function FieldRow({
  columns = 'pair',
  className,
  children
}: {
  columns?: keyof typeof COLUMNS
  className?: string
  children: ReactNode
}): ReactElement {
  return (
    <div
      data-slot="field-row"
      className={cn(
        'grid items-start gap-x-3 gap-y-2 *:grid *:grid-rows-subgrid *:only:col-span-full',
        // Label and control; a third row only while some field has a message under it — an empty third row would
        // still add its gap under the row.
        '*:row-span-2 has-[:is([data-slot=field-error],[data-slot=field-description])]:*:row-span-3',
        COLUMNS[columns],
        className
      )}
    >
      {children}
    </div>
  )
}
