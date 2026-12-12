import type { ComponentType } from 'react'
import type { Bookmark } from '@shared/domain/bookmarks'
import type { CalendarItem } from '@shared/domain/calendar'
import type { Subscription } from '@shared/domain/finance'
import type { Idea } from '@shared/domain/ideas'
import type { RecordMenuDef } from '@/components/common/record-menu/model'
import type {
  SkeletonKind,
  SkeletonShape
} from '@/components/common/feedback/page-skeleton/page-skeleton-model'
import type { UiState } from '@/stores/ui-store'

/**
 * The contract between the core and a domain (docs/architecture.md §2). A domain's `index.ts` imports only this
 * file (plus its own `model/`, `@shared` and icons): pages and components come in through dynamic imports, so the
 * manifests, read eagerly by `registry/index.ts`, add almost nothing to the entry chunk.
 */

/**
 * What a route tells the shell before its chunk arrives: the skeleton kind and the page's shape (SkeletonShape: its
 * header, filter row and body), so the fallback has the page's geometry. `hub` — tabs of one section (finance) share
 * it: switching a tab doesn't replay the page entrance over the same header, and the stub draws the real tab row.
 */
export interface RouteHandle extends SkeletonShape {
  skeleton: SkeletonKind
}

/** A component loaded on first use (`React.lazy` takes it as is). */
export type LazyComponent<P = object> = () => Promise<{ default: ComponentType<P> }>

export interface DomainRoute {
  /** Relative to the shell route, without the leading slash: `boards/:id`. */
  path: string
  /** `() => import('./views').then((m) => m.XPage)` — one lazy chunk per domain. */
  page: () => Promise<ComponentType>
  handle: RouteHandle
  /** Remount the page when only `:id` changes (KeyedById): edit mode and autosaves don't leak to the next record. */
  keyedById?: boolean
}

/** A card on «Налаштування», placed by `order` among the cards of all domains. */
export interface SettingsCard {
  id: string
  order: number
  load: LazyComponent
}

/** Something the shell keeps mounted next to the page (a host dialog), optionally only once `mountOn` is true. */
export interface ShellOverlay {
  id: string
  load: LazyComponent
  /** Mount on the first time this is true and keep it mounted (so the close animation plays). */
  mountOn?: (ui: UiState) => boolean
}

export interface OpenCtx {
  onOpen: () => void
}

export interface CardSheetProps {
  cardId: string | null
  onClose: () => void
}

export interface SubscriptionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  month: string
  prefill?: { title?: string; url?: string }
  payerChoice?: boolean
  onSaved?: (s: Subscription) => void | Promise<unknown>
}

/** What one domain offers the others: read with `provided(key)`; every key has exactly one provider. */
export interface Provides {
  'ideas.menu': RecordMenuDef<Idea, OpenCtx>
  'bookmarks.menu': RecordMenuDef<Bookmark, OpenCtx>
  'calendar.itemMenu': RecordMenuDef<CalendarItem, OpenCtx>
  'boards.cardSheet': LazyComponent<CardSheetProps>
  'finance.subscriptionDialog': LazyComponent<SubscriptionDialogProps>
}

export interface DomainManifest {
  /** Equals the domain's folder name. */
  id: string
  routes?: readonly DomainRoute[]
  provides?: Partial<Provides>
  settingsCards?: readonly SettingsCard[]
  overlays?: readonly ShellOverlay[]
}

export const defineDomain = (m: DomainManifest): DomainManifest => m
