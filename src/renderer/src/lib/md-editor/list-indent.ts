import { type ChangeSpec, type EditorState, type Line, type StateCommand } from '@codemirror/state'
import { inCode } from './syntax'

/** Tab / Shift+Tab in a Markdown list: nesting an item with everything under it (the keymap is in setup.ts). */

/** A list item marker: indentation, then `-` `*` `+` `1.` `1)` (with a task box). */
const ITEM_RE = /^([ \t]*)((?:[-+*]|(\d{1,9})[.)])[ \t]+(?:\[[ xX]\][ \t]+)?)/

interface Item {
  line: Line
  indent: number
  /** The marker with its spaces (`- `, `12. `, `- [ ] `): a child is indented by its width. */
  width: number
  number: number | null
}

const tabWidth = (s: string): number => s.replace(/\t/g, '    ').length

function itemAt(line: Line): Item | null {
  const m = ITEM_RE.exec(line.text)
  if (!m) return null
  // A child sits under the item's text, not under its task box: `- [ ] a` nests at 2, like `- a`.
  const marker = /^(?:[-+*]|\d{1,9}[.)])[ \t]+/.exec(m[2])![0]
  return { line, indent: tabWidth(m[1]), width: marker.length, number: m[3] ? Number(m[3]) : null }
}

/** The nearest list item above `line` that is indented less than `below` (its parent), skipping blank lines. */
function itemAbove(state: EditorState, line: Line, below: number): Item | null {
  for (let n = line.number - 1; n >= 1; n--) {
    const prev = state.doc.line(n)
    if (!prev.text.trim()) continue
    const item = itemAt(prev)
    const indent = tabWidth(/^[ \t]*/.exec(prev.text)![0])
    if (item && item.indent < below) return item
    // Text of a less indented paragraph ends the search: the list is over above it.
    if (!item && indent < below && indent === 0) return null
  }
  return null
}

/** The previous item at exactly `indent` within the same parent, or null when `line` would be the first one. */
function siblingAbove(state: EditorState, line: Line, indent: number): Item | null {
  for (let n = line.number - 1; n >= 1; n--) {
    const prev = state.doc.line(n)
    if (!prev.text.trim()) continue
    const item = itemAt(prev)
    const own = tabWidth(/^[ \t]*/.exec(prev.text)![0])
    if (item && item.indent === indent) return item
    if (own < indent) return null
  }
  return null
}

/** The lines under an item that belong to it (nested items, continuation text): they move with it. */
function subtree(state: EditorState, item: Item): Line[] {
  const out: Line[] = []
  for (let n = item.line.number + 1; n <= state.doc.lines; n++) {
    const line = state.doc.line(n)
    if (!line.text.trim()) {
      out.push(line)
      continue
    }
    if (tabWidth(/^[ \t]*/.exec(line.text)![0]) <= item.indent) break
    out.push(line)
  }
  // Blank lines after the last child are not part of it.
  while (out.length && !out[out.length - 1].text.trim()) out.pop()
  return out
}

/** Re-indents `line` from its current indentation to `indent` columns (spaces). */
function reindent(line: Line, indent: number): ChangeSpec {
  const current = /^[ \t]*/.exec(line.text)![0]
  return {
    from: line.from,
    to: line.from + current.length,
    insert: ' '.repeat(Math.max(0, indent))
  }
}

/** A new number for an ordered item that moved: 1 as the first of its list, the next one after a sibling. */
function renumber(state: EditorState, item: Item, indent: number): ChangeSpec | null {
  if (item.number === null) return null
  const prev = siblingAbove(state, item.line, indent)
  const next = prev?.number !== null && prev?.number !== undefined ? prev.number + 1 : 1
  if (next === item.number) return null
  const at = item.line.from + /^[ \t]*/.exec(item.line.text)![0].length
  return { from: at, to: at + String(item.number).length, insert: String(next) }
}

function shiftItem(state: EditorState, item: Item, indent: number): ChangeSpec[] {
  const delta = indent - item.indent
  const changes: ChangeSpec[] = [reindent(item.line, indent)]
  const number = renumber(state, item, indent)
  if (number) changes.push(number)
  for (const line of subtree(state, item)) {
    if (!line.text.trim()) continue
    changes.push(reindent(line, tabWidth(/^[ \t]*/.exec(line.text)![0]) + delta))
  }
  return changes
}

/** The list items the selection touches (the caret's line or every selected line), in order. */
function selectedItems(state: EditorState): Item[] | null {
  const { main } = state.selection
  const first = state.doc.lineAt(main.from)
  const last = state.doc.lineAt(main.to)
  const head = itemAt(first)
  if (!head || inCode(state, first.from)) return null
  const items: Item[] = []
  for (let n = first.number; n <= last.number; n++) {
    const item = itemAt(state.doc.line(n))
    if (item) items.push(item)
  }
  return items
}

/**
 * Tab in a list item nests it under the item above (its text column: 2 for `- `, 3 for `1. `), with everything
 * nested under it; an ordered item starts its new list at 1. The first item of a list has nothing to nest under —
 * Tab is still taken, so the focus doesn't jump out of the text mid-list. Outside a list: false (Tab moves focus).
 */
export const indentListItem: StateCommand = ({ state, dispatch }) => {
  const items = selectedItems(state)
  if (!items) return false
  const top = items[0]
  const parent = siblingAbove(state, top.line, top.indent)
  if (!parent) return true
  const delta = parent.indent + parent.width - top.indent
  const changes =
    items.length === 1
      ? shiftItem(state, top, top.indent + delta)
      : items.flatMap((item) => [
          reindent(item.line, item.indent + delta),
          ...(item === top
            ? [renumber(state, item, item.indent + delta)].filter((c): c is ChangeSpec => !!c)
            : [])
        ])
  dispatch(state.update({ changes, scrollIntoView: true, userEvent: 'input.indent' }))
  return true
}

/**
 * Shift+Tab in a nested list item moves it back under its parent's level, with its own nested lines. A top-level
 * item: false — Shift+Tab leaves the field as usual.
 */
export const outdentListItem: StateCommand = ({ state, dispatch }) => {
  const items = selectedItems(state)
  if (!items) return false
  const top = items[0]
  if (top.indent === 0) return false
  const parent = itemAbove(state, top.line, top.indent)
  const indent = parent ? parent.indent : 0
  const delta = indent - top.indent
  const changes =
    items.length === 1
      ? shiftItem(state, top, indent)
      : items.map((item) => reindent(item.line, Math.max(0, item.indent + delta)))
  dispatch(state.update({ changes, scrollIntoView: true, userEvent: 'delete.dedent' }))
  return true
}
