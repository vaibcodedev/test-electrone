import { cva, type VariantProps } from 'class-variance-authority'

/**
 * RecordCard (docs/design-system.md → §10 «Картка запису»): one record card on shadcn `Card`. The root is a grid
 * with named areas, every slot takes its own area, so the slots can come in any order and an absent slot leaves
 * no gap: rows have no `gap`, a present slot brings its own margin. The `body` row is `1fr`: cards of one grid
 * row have the same height and the badges, progress and meta sit on the bottom edge.
 */
export const recordCardVariants = cva(
  [
    'group/record-card relative isolate grid h-full min-w-0 gap-0 text-card-foreground',
    // Whatever is clickable inside (⋯, a copy button, a badge with a tooltip) sits above the stretched title link.
    "[&_:is(button,a[href],[tabindex='0']):not([data-card-link])]:z-10",
    // A value with a `title` (the full name, the exact sum, a path) sits above the link too, so its tooltip shows;
    // a click on it still opens the record (forwardCardClick).
    '[&_[title]:not(button,a)]:relative [&_[title]:not(button,a)]:z-1',
    // Clickable card (the title is a link or a button, useCardLink): pointer, hover fill and a ≥3:1 ring on
    // hover; the keyboard focus of the title link draws a 2px ring around the whole card.
    // No fill fade: opening a record swaps the whole palette of the card (fill and text tokens) at once, and a fade of
    // the fill alone left dark text on a grey fill, then — fading both — a white card with no readable text midway.
    'transition-[box-shadow] duration-150 ease-soft',
    'has-data-[card-link]:cursor-pointer has-data-[card-link]:hover:inset-ring has-data-[card-link]:hover:inset-ring-(--card-ring)',
    'has-[[data-card-link]:focus-visible]:inset-ring-2 has-[[data-card-link]:focus-visible]:inset-ring-ring',
    // Sortable: the placeholder left in the list fades, the copy under the pointer (DragOverlay) lifts.
    'in-data-dragging:opacity-40 in-data-drag-overlay:shadow-xl in-data-drag-overlay:inset-ring-2 in-data-drag-overlay:inset-ring-ring',
    // Windows high contrast: the record open beside the list is outlined in Highlight (its ink fill is dropped).
    'forced-colors:data-selected:outline-2 forced-colors:data-selected:-outline-offset-2 forced-colors:data-selected:outline-[Highlight]'
  ],
  {
    variants: {
      layout: {
        // Title on top, then description; the body stretches; badges, progress and meta at the bottom.
        stack:
          "grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto_1fr_auto_auto_auto_auto] [grid-template-areas:'media_menu'_'title_menu'_'desc_desc'_'body_body'_'badges_badges'_'progress_progress'_'meta_meta'_'figures_figures']",
        // A cover picture edge to edge (concentric: 24 outside, 6 padding, 18 inside), the text below it.
        media:
          "rounded-2xl grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto_1fr_auto_auto_auto_auto] [grid-template-areas:'media_media'_'title_menu'_'desc_desc'_'body_body'_'badges_badges'_'progress_progress'_'meta_meta'_'figures_figures'] [&>:not([data-slot=record-card-media]):not([data-slot=record-card-overlay])]:mx-3.5 [&>:last-child]:mb-3.5",
        // One line of title and one of description: dense grids, a list beside an open record.
        compact:
          "grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto_1fr_auto_auto_auto_auto] [grid-template-areas:'media_menu'_'title_menu'_'desc_desc'_'body_body'_'badges_badges'_'progress_progress'_'meta_meta'_'figures_figures']",
        // Media (avatar, icon, preview) on the left through all rows, the text on the right.
        row: "grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_auto_1fr_auto_auto_auto_auto] [grid-template-areas:'media_title_menu'_'media_desc_desc'_'media_body_body'_'media_badges_badges'_'media_progress_progress'_'media_meta_meta'_'figures_figures_figures']",
        // A list row whose columns line up from row to row (projects, debts), by the row's own width (RecordCard
        // wraps it in a container): every track after the name is a fixed share of the row, whatever the content.
        // - Narrow: a stack — name and «⋯», description, badges, body, figures.
        // - From 36rem: name and badges (at the right) on top; the body under the name, the figures under the badges.
        // - From 56rem: one line — name, badges in a column of their own, body, «⋯», figures. «⋯» shows on hover, so
        //   it stands before the figures: at the end of the row its empty column read as a hole.
        table: [
          "grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto_auto_auto] [grid-template-areas:'title_menu'_'desc_desc'_'badges_badges'_'body_body'_'figures_figures']",
          "@xl:grid-cols-[minmax(0,1fr)_17rem_auto] @xl:grid-rows-[auto_auto_auto] @xl:gap-x-5 @xl:[grid-template-areas:'title_badges_menu'_'desc_badges_menu'_'body_figures_figures']",
          "@4xl:grid-cols-[minmax(0,1fr)_6.5rem_30%_auto_17rem] @4xl:grid-rows-[1fr_auto_auto_1fr] @4xl:[grid-template-areas:'._badges_body_menu_figures'_'title_badges_body_menu_figures'_'desc_badges_body_menu_figures'_'._badges_body_menu_figures']"
        ]
      },
      density: {
        default: 'p-5',
        compact: 'p-4'
      },
      // The tokens are remapped inside, so every child (muted text, soft buttons, tags, focus) follows the surface
      // without classes of its own.
      accent: {
        paper: 'bg-surface has-data-[card-link]:hover:bg-(--tile-hover)',
        ink: 'bg-ink text-ink-foreground [--foreground:var(--ink-foreground)] [--muted-foreground:var(--ink-muted)] [--ring:var(--ink-accent)] [--input:color-mix(in_oklab,var(--ink-foreground)_25%,transparent)] [--card-ring:color-mix(in_oklab,var(--ink),var(--ink-foreground)_50%)]',
        lime: 'bg-lime text-lime-foreground [--foreground:var(--lime-foreground)] [--muted-foreground:color-mix(in_oklab,var(--lime),var(--lime-foreground)_80%)] has-data-[card-link]:hover:brightness-97',
        // A mini-card inside a surface tile (a kanban column, §4): the page's paper, one radius step down.
        nested:
          'rounded-2xl bg-card has-data-[card-link]:hover:bg-[color-mix(in_oklab,var(--card),var(--foreground)_7%)]'
      },
      // Archived: no fill, a hairline instead — the text keeps its contrast (opacity dropped it below 4.5:1); the
      // word «Архів» is a badge the tile adds.
      archived: {
        true: 'bg-transparent inset-ring inset-ring-foreground/15',
        false: ''
      }
    },
    compoundVariants: [
      // The frame is 6px whatever the density (24 outside → 6 → 18 inside).
      { layout: 'media', className: 'p-1.5' },
      // A kanban column is 288 wide: 12 around the text, as the column's own add form.
      { accent: 'nested', density: 'compact', className: 'p-3' }
    ],
    defaultVariants: { layout: 'stack', density: 'default', accent: 'paper', archived: false }
  }
)

export type RecordCardVariants = VariantProps<typeof recordCardVariants>
export type RecordCardLayout = NonNullable<RecordCardVariants['layout']>
export type RecordCardAccent = NonNullable<RecordCardVariants['accent']>
export type RecordCardDensity = NonNullable<RecordCardVariants['density']>

/**
 * What a record says instead of the missing description, on the grid tile and on the list row alike (§10 «Запис без
 * тексту»; the look is `MissingText`: italic, muted).
 */
export const NO_DESCRIPTION = 'Опису ще немає'

/** Title type by layout: the board's display title, a body-size title in dense cards. */
export const TITLE_TYPE: Record<RecordCardLayout, string> = {
  stack: 'text-lead font-semibold',
  media: 'text-body font-semibold',
  compact: 'text-body font-semibold',
  row: 'text-body font-semibold',
  table: 'text-body font-semibold'
}

/** Lines of the title and of the description (compact: one each). */
export const CLAMP: Record<RecordCardLayout, { title: string; desc: string }> = {
  stack: { title: 'line-clamp-2', desc: 'line-clamp-2' },
  media: { title: 'line-clamp-2', desc: 'line-clamp-2' },
  compact: { title: 'block min-w-0 truncate', desc: 'line-clamp-1' },
  row: { title: 'line-clamp-2', desc: 'line-clamp-2' },
  table: { title: 'line-clamp-2', desc: 'line-clamp-2' }
}

/**
 * Where the slots of a `table` row stand in its columns: the badges at the right of the name from 36rem (at the start
 * of their own column from 56rem), the body, the figures and «⋯» on the row's middle line.
 */
export const TABLE_SLOT = {
  badges: 'mt-2 @xl:mt-0 @xl:self-center @xl:justify-self-end @4xl:justify-self-start',
  body: 'self-center @4xl:mt-0',
  figures: '@4xl:mt-0 @4xl:self-center',
  menu: '@4xl:-mx-2 @4xl:mt-0 @4xl:self-center'
} as const

/** Badges shown before «+N». */
export const BADGES_MAX = 3

/** SegmentBar tone on each surface (docs/design-system.md §7). */
export const PROGRESS_TONE = { paper: 'lime', ink: 'on-ink', lime: 'ink', nested: 'lime' } as const

/** Segments of the progress bar: one per item up to 8 (§7: never more segments than items). */
export const PROGRESS_SEGMENTS_MAX = 8
