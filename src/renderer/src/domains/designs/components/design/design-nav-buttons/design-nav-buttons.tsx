import type { ReactElement } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { ButtonGroup } from '@/components/ui/button-group'
import { IconAction } from '@/components/common/actions/icon-action'
import type { DesignNav } from '../../../model/types'

/**
 * «‹ ›» in the header: the same steps as ← / →, for the mouse. A design saves itself (saveModel 'auto'), so they are
 * always there; an `explicit` record being edited would hide them (the record is held).
 */
export function DesignNavButtons({ nav }: { nav: DesignNav }): ReactElement | null {
  const mode = useDetailMode()
  if (mode.editing && !mode.auto) return null
  return (
    <ButtonGroup aria-label="Інші дизайни">
      <IconAction
        size="icon-sm"
        label="Попередній дизайн"
        shortcut="←"
        disabled={!nav.prev}
        onClick={() => nav.go(nav.prev)}
      >
        <ChevronLeft />
      </IconAction>
      <IconAction
        size="icon-sm"
        label="Наступний дизайн"
        shortcut="→"
        disabled={!nav.next}
        onClick={() => nav.go(nav.next)}
      >
        <ChevronRight />
      </IconAction>
    </ButtonGroup>
  )
}
