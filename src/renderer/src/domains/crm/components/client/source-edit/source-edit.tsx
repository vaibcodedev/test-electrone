import { type ReactElement } from 'react'
import { type Client, type ClientPatch } from '@shared/domain/crm'
import { ClientPlatformFields } from '../../platform/client-platform-fields'
import { PlatformSelect } from '../../platform/platform-select'

export function SourceEdit({
  c,
  patch
}: {
  c: Client
  patch: (p: ClientPatch) => void
}): ReactElement {
  return (
    <>
      <PlatformSelect
        aria-label="Платформа"
        value={c.platformId}
        onChange={(platformId) => patch({ platformId })}
      />
      {c.platformId && (
        <ClientPlatformFields
          key={`pf-${c.platformId}`}
          currency={c.currency}
          value={c}
          onChange={(p) => patch(p)}
        />
      )}
    </>
  )
}
