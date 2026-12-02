import type { ReactElement } from 'react'
import { Command, CommandList } from '@/components/ui/command'

/** Stories only: the palette's groups live inside a cmdk list, this is the frame they are drawn in. */
export function PaletteFrame({ children }: { children: ReactElement }): ReactElement {
  return (
    <Command className="w-96 rounded-2xl border">
      <CommandList>{children}</CommandList>
    </Command>
  )
}
