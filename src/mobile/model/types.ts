/** A snapshot turned into what the screens draw: sections → groups → entries → blocks of a record. */
import type { PhoneSection } from '@shared/domain/phone'

export interface Fact {
  label: string
  value: string
  /** mailto:, tel: or a web address. */
  href?: string
}

export interface CheckItem {
  text: string
  hint: string
  section: string
  done: boolean
}

export type Block =
  | { type: 'facts'; label?: string; rows: Fact[] }
  /** Markdown; `copy` adds «Копіювати» (a prompt). */
  | { type: 'markdown'; label?: string; text: string; copy?: boolean }
  /** Plain text with its line breaks, always with «Копіювати». */
  | { type: 'code'; label?: string; text: string }
  | { type: 'checklist'; items: CheckItem[] }

export interface Entry {
  /** Unique within its section (the address of the record). */
  key: string
  title: string
  hint: string
  aside?: string
  tags: string[]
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
  count: number
}
