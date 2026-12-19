/** A snapshot turned into what the screens draw: sections → groups → entries → blocks of a record. */
import type { PhoneSection } from '@shared/domain/phone'

/** Badge colours a status may take (docs/design-system.md §6): lime stays the screen's one accent. */
export type Tone = 'soft' | 'outline' | 'info' | 'warn' | 'success' | 'destructive'

/** A badge: a type, a status, a state. */
export interface Mark {
  text: string
  tone: Tone
  /** A colour dot before the text, like a tag's (a template's «для чого»). */
  dot?: string
}

export interface Fact {
  label: string
  value: string
  /** mailto:, tel: or a web address. */
  href?: string
  /** The value is a status: drawn as a badge of this tone. */
  tone?: Tone
}

/** A number with its label (a stat tile, a figure on a card). */
export interface Figure {
  label: string
  value: string
  hint?: string
  /** Something is wrong (overdue, a shortfall): the label says so in warn. */
  warn?: boolean
}

/** «Готово X з Y»; `states` — one segment per item (a checklist). */
export interface Progress {
  done: number
  total: number
  label?: string
  states?: boolean[]
  /** A sum, not a count of steps: one bar, no segments. */
  continuous?: boolean
}

export interface CheckItem {
  /** Snapshots of older Vaults have none: such an item can't be ticked on the phone. */
  id?: string
  text: string
  hint: string
  section: string
  done: boolean
}

export type Block =
  | { type: 'facts'; label?: string; rows: Fact[] }
  /** Markdown; `copy` adds «Скопіювати» (a prompt). */
  | { type: 'markdown'; label?: string; text: string; copy?: boolean }
  /** Code (an install command): highlighted on the code background, with «Скопіювати». */
  | { type: 'code'; label?: string; text: string; lang: string }
  /** Plain text with its line breaks: a template, examples (with «Скопіювати»), a plain note (`copy` false). */
  | { type: 'text'; label?: string; text: string; copy?: boolean }
  /** A template's versions: its {variables} filled in on the phone, then copied (TemplateFill). */
  | { type: 'template'; versions: { name: string; body: string }[] }
  /** `tick` — a run that can be ticked here: its id, or the id of the entry that starts it on this phone. */
  | { type: 'checklist'; items: CheckItem[]; tick?: TickTarget }
  /** The record's main number on an ink card (a debt's balance, a plan's monthly sum, a month's profit). */
  | {
      type: 'hero'
      label: string
      value: string
      aside?: string
      caption?: string
      progress?: Progress
      note?: string
    }
  | { type: 'figures'; label?: string; items: Figure[] }
  /** A checklist's «4/10» tile with its segments. */
  | { type: 'progress'; progress: Progress }
  /** A history, newest first (a debt's); `note` — under it (only the newest are here). */
  | { type: 'ledger'; label: string; rows: LedgerRow[]; note?: string }

export type TickTarget = { run: string } | { startOp: string } | { card: string }

/** One line of a history (a debt's): what happened and when, then what it did to the balance and what is left. */
export interface LedgerRow {
  key: string
  title: string
  date: string
  /** A line under it: interest in a payment, a note. */
  detail?: string
  /** The change, signed («−1 000 ₴», «+250 ₴»). */
  change: string
  /** The change lowers what is owed (drawn in success). */
  down?: boolean
  /** «залишок 9 000 ₴». */
  after: string
}

export interface Entry {
  /** Unique within its section (the address of the record). */
  key: string
  title: string
  /** The second line of the card: a description, a date, a client. */
  hint: string
  /** On the card's right: a sum (money) or a short value. */
  aside?: string
  /** Type and status badges, on the card and above the record's title. */
  marks?: Mark[]
  tags: string[]
  /** A bar on the card (a checklist, reading progress). */
  progress?: Progress
  /** Small tiles on the card (a client's paid / expected). */
  figures?: Figure[]
  /** A bookmark: its site mark (drawn from the address, never loaded). */
  site?: { url: string; title: string }
  /** Last change: the card's time and «Змінено …» under the record. */
  updatedAt?: number
  /** Everything searchable, lower case. */
  search: string
  blocks: Block[]
}

export interface Group {
  id: string
  title: string
  entries: Entry[]
}

export interface SectionView {
  id: PhoneSection
  label: string
  groups: Group[]
  /** Records (month totals and summaries are not counted). */
  count: number
  /** Tiles over the list: the section's totals (debts, the current month). */
  summary?: Figure[]
  /** A warning over the list (a plan's deficit). */
  notice?: string
}
