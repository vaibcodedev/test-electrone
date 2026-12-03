import { type ReactElement } from 'react'
import { Copy } from 'lucide-react'
import { copyText } from '@/components/common/actions/copy-text'
import { IconAction } from '@/components/common/actions/icon-action'
import { ValueCell } from '../value-cell'

/** A plain value with «Скопіювати». */
export function PlainCell({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <ValueCell label={label} value={value} full={value}>
      <IconAction
        label={`Скопіювати: ${label.toLowerCase()}`}
        onClick={() => void copyText(value, `${label} — скопійовано`)}
      >
        <Copy />
      </IconAction>
    </ValueCell>
  )
}
