import type { ReactElement } from 'react'
import { Kbd, KbdGroup } from '@/components/ui/kbd'

export function Keys({ keys }: { keys: string[] }): ReactElement {
  return (
    <KbdGroup>
      {keys.map((k) => (
        <Kbd key={k}>{k}</Kbd>
      ))}
    </KbdGroup>
  )
}
