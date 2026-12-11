import { type ReactElement } from 'react'
import { copyText } from '@/components/common/actions/copy-text'
import { CopyAction } from '../copy-action'
import { ValueCell } from '../value-cell'

/** A plain value with its named copy («Скопіювати: хост»; `copyLabel` where the place has its own words). */
export function PlainCell({
  label,
  value,
  copyLabel,
  copied
}: {
  label: string
  value: string
  copyLabel?: string
  /** The toast: «Хост — скопійовано» by default. */
  copied?: string
}): ReactElement {
  return (
    <ValueCell label={label} value={value} full={value}>
      <CopyAction
        label={copyLabel ?? `Скопіювати: ${label.toLowerCase()}`}
        onCopy={() => copyText(value, copied ?? `${label} — скопійовано`)}
      />
    </ValueCell>
  )
}
