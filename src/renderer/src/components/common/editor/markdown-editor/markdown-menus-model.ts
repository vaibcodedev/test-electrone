import type { RefObject } from 'react'
import {
  CodeXml,
  Heading1,
  Heading2,
  Link2,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Quote,
  Table2,
  type LucideIcon
} from 'lucide-react'
import type { MenuKey } from '@/lib/md-editor/setup'
import type { SlashCommandId } from '@/lib/md-editor/slash-commands'

/**
 * The lists of a Markdown field's «/» and «[[» menus. Focus stays in the text the whole time (Notion, Obsidian):
 * the editor hands its ↑ ↓ Enter Tab to the list through `keysRef`, and the list tells the editor which option is
 * highlighted (`onActive`), so a screen reader hears it through aria-activedescendant.
 */
export interface MenuListProps {
  /** The list puts its key handler here: true — the key was its. */
  keysRef: RefObject<((key: MenuKey) => boolean) | null>
  /** The listbox id and the highlighted option id, for the editor's aria-controls / aria-activedescendant. */
  onActive: (listId: string | undefined, optionId: string | undefined) => void
}

export const SLASH_ICON: Record<SlashCommandId, LucideIcon> = {
  h1: Heading1,
  h2: Heading2,
  list: List,
  ordered: ListOrdered,
  todo: ListTodo,
  quote: Quote,
  code: CodeXml,
  table: Table2,
  divider: Minus,
  link: Link2
}
