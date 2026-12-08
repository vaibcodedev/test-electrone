import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Card } from '@/components/ui/card'
import { RecordMenu, type RecordMenuBinding } from '@/components/common/record-menu'
import { RecordCardContext } from './record-card-context'
import { recordCardVariants, type RecordCardVariants } from './record-card-model'
import { forwardCardClick } from './use-card-link'
import { RecordCardTitle } from './record-card-title'
import { RecordCardFigures } from './record-card-figures'
import {
  RecordCardBadges,
  RecordCardBody,
  RecordCardDescription,
  RecordCardMedia,
  RecordCardMenu,
  RecordCardMeta,
  RecordCardProgress
} from './record-card-slots'
import {
  RecordCardFrame,
  RecordCardImage,
  RecordCardOverlay,
  RecordCardOverlayAction,
  RecordCardOverlayMenu
} from './record-card-media'

/**
 * One card of a record (docs/design-system.md §10 «Картка запису»). Compound: the root draws the surface and the
 * states, the slots (`RecordCard.Title`, `.Description`, `.Media`, `.Body`, `.Badges`, `.Progress`, `.Meta`,
 * `.Menu`, `.Figures`) place themselves in the root's grid. Behaviour is not a flag here: the title becomes a stretched link
 * with `to` / `onOpen` (useCardLink), dragging is `SortableRecordCard` around it, `menu` brings the right click.
 */
export function RecordCard({
  layout,
  density,
  accent,
  archived,
  menu,
  selected = false,
  className,
  children,
  onClick,
  ...props
}: RecordCardVariants &
  Omit<ComponentProps<'div'>, 'children'> & {
    /** The record's menu: right click anywhere on the card, «⋯» where `RecordCard.Menu` stands. */
    menu?: RecordMenuBinding
    /** The record open beside the list. */
    selected?: boolean
    children: ReactNode
  }): ReactElement {
  const state = {
    layout: layout ?? 'stack',
    accent: accent ?? 'paper',
    density: density ?? 'default',
    archived: !!archived,
    selected
  }
  const card = (
    <Card
      {...props}
      data-card="record"
      data-layout={state.layout}
      data-accent={state.accent}
      data-selected={selected || undefined}
      data-archived={archived || undefined}
      // `in-data-active` of the shared chips (TagList): the ink tone inside an ink card.
      data-active={state.accent === 'ink' || undefined}
      className={cn(recordCardVariants({ layout, density, accent, archived }), className)}
      onClick={(e) => {
        onClick?.(e)
        forwardCardClick(e)
      }}
    >
      {children}
    </Card>
  )
  const withMenu = menu ? (
    <RecordMenu asChild def={menu.def} record={menu.record} ctx={menu.ctx}>
      {card}
    </RecordMenu>
  ) : (
    card
  )
  return (
    <RecordCardContext.Provider value={state}>
      {/* A table row lays its columns out by its own width: the container is around the card, not on it. */}
      {state.layout === 'table' ? <div className="@container">{withMenu}</div> : withMenu}
    </RecordCardContext.Provider>
  )
}

// Compound slots: `RecordCard.Title`… (function expandos keep `RecordCard` a plain component for Fast Refresh).
RecordCard.Title = RecordCardTitle
RecordCard.Description = RecordCardDescription
RecordCard.Media = RecordCardMedia
RecordCard.Body = RecordCardBody
RecordCard.Badges = RecordCardBadges
RecordCard.Progress = RecordCardProgress
RecordCard.Meta = RecordCardMeta
RecordCard.Menu = RecordCardMenu
// Windows «label — value» at the bottom of the card: record-card-figures/.
RecordCard.Figures = RecordCardFigures
// The picture of a `layout="media"` card: record-card-media.tsx.
RecordCard.Frame = RecordCardFrame
RecordCard.Image = RecordCardImage
RecordCard.Overlay = RecordCardOverlay
RecordCard.OverlayAction = RecordCardOverlayAction
RecordCard.OverlayMenu = RecordCardOverlayMenu
