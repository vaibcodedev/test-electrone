import type { EditorView } from '@codemirror/view'
import { toast } from 'sonner'
import type { EntitySummary } from '@shared/domain/common'
import { wikiLink } from '@shared/wikilinks'
import { closeMenu, openMenu } from './menu'
import { slashCommandEdit, type SlashCommand } from './slash-commands'

const NO_ROOM = 'Блок не вміщається: у полі закінчилося місце'

/** «[[» menu pick: the `[[запит` becomes a link to the record; refused with a toast when the field has no room. */
export function insertRecordLink(
  view: EditorView | null,
  item: EntitySummary,
  maxLength: number | undefined
): void {
  const trigger = view && openMenu(view.state)
  if (!view || !trigger) return
  const link = wikiLink(item, item.title)
  const to = view.state.selection.main.head
  if (maxLength && view.state.doc.length - (to - trigger.from) + link.length > maxLength) {
    toast.error('Посилання не вміщається: у полі закінчилося місце')
    return
  }
  view.dispatch({
    changes: { from: trigger.from, to, insert: link },
    selection: { anchor: trigger.from + link.length },
    effects: closeMenu.of(null),
    scrollIntoView: true,
    userEvent: 'input.complete'
  })
  view.focus()
}

/** «/» menu pick: the `/запит` becomes the block; refused with a toast when the field has no room. */
export function runSlashCommand(
  view: EditorView | null,
  command: SlashCommand,
  maxLength: number | undefined
): void {
  const trigger = view && openMenu(view.state)
  if (!view || !trigger) return
  const spec = slashCommandEdit(
    view.state,
    command.id,
    trigger.from,
    view.state.selection.main.head
  )
  const tr = view.state.update(spec, {
    // «Посилання на запис» leaves `[[`: the record menu opens on it by itself.
    effects: command.id === 'link' ? [] : closeMenu.of(null),
    scrollIntoView: true,
    userEvent: 'input.complete'
  })
  if (maxLength && tr.newDoc.length > maxLength && tr.newDoc.length > view.state.doc.length) {
    toast.error(NO_ROOM)
    return
  }
  view.dispatch(tr)
  view.focus()
}
