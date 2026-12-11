import type { ReactElement } from 'react'
import { credentialMainLine, type Credential } from '@shared/domain/credentials'
import { copyText } from '@/components/common/actions/copy-text'
import { lineCopy } from '../../../model/credential-view'
import { CopyAction } from '../copy-action'

/**
 * Who and where, at a glance: `deploy@203.0.113.10:22`, `postgres://app@db:5432/shop`, the login. Monospace and in
 * the text colour — it is the value people come for. The copy beside it says what it copies; a long line ends with
 * «…», the whole of it on hover (a block of its own with `title`, §10 «Значення з тултіпом у RecordCard»).
 */
export function MainLine({ item }: { item: Credential }): ReactElement | null {
  const line = credentialMainLine(item)
  if (!line) return null
  const copy = lineCopy(item)
  return (
    <div className="flex min-h-6 min-w-0 items-center gap-1">
      <span
        className="selectable block min-w-0 truncate font-mono text-caption text-foreground"
        title={line}
        data-credential-line
      >
        {line}
      </span>
      {copy && <CopyAction label={copy.label} onCopy={() => copyText(copy.value, copy.done)} />}
    </div>
  )
}
