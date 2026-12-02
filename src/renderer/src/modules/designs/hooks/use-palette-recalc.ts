import { useRef, useState } from 'react'
import type { Design } from '@shared/domain/designs'
import { reportError } from '@/lib/error-reporting'
import { fillPalette } from '../model/media'
import type { PaletteState } from '../model/types'

/**
 * The palette extraction of the open design. The write itself refreshes the queries (data:changed). The same
 * image twice shares one extraction (fillPalette), and one started for a replaced image never writes its colours.
 */
export function usePaletteRecalc(
  design: Pick<Design, 'id' | 'imagePath'>
): [state: PaletteState, recalc: (target?: Pick<Design, 'id' | 'imagePath'>) => Promise<void>] {
  const [palette, setPalette] = useState<PaletteState>('idle')
  /** Only the latest extraction sets the state: one for a replaced image ends without colours and must not say «Не вдалося». */
  const latest = useRef(0)
  const recalc = async (target: Pick<Design, 'id' | 'imagePath'> = design): Promise<void> => {
    const call = ++latest.current
    setPalette('busy')
    let next: PaletteState
    try {
      next = (await fillPalette(target)).length ? 'idle' : 'failed'
    } catch (e) {
      reportError(e, 'designs:palette')
      next = 'failed'
    }
    if (call === latest.current) setPalette(next)
  }
  return [palette, recalc]
}
