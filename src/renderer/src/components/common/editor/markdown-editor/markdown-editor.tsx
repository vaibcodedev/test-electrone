import type { CSSProperties, ReactElement, SyntheticEvent } from 'react'
import { insertRecordLink, runSlashCommand } from '@/lib/md-editor/menu-actions'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { Kbd } from '@/components/ui/kbd'
import { cn } from '@/lib/utils'
import { SlashMenuList } from './slash-menu-list'
import { WikiMenuList } from './wiki-menu-list'
import { LinkChipIcons } from './link-chip-icons'
import { useMarkdownEditor, type MarkdownEditorOptions } from './use-markdown-editor'

const preventDefault = (e: Event | SyntheticEvent): void => e.preventDefault()

/**
 * The text editor of a Markdown field (CodeMirror 6; shadcn has no editor): controlled `value` + `onChange`,
 * `maxLength`, a placeholder, grows with the text like a Textarea and is framed like one. Inside:
 * - record links `[Назва](vault:…)` show as chips with the record's current title (lib/md-editor/link-chips.ts);
 * - `/` at the start of a line or after a space opens the block menu, `[[` the record menu (lib/md-editor/menu.ts);
 * - lists continue on Enter, Tab nests an item, Ctrl+B / Ctrl+I / Ctrl+K wrap the selection (smart-keys.ts);
 * - a quiet footer line inside the frame says so («[[ — посилання на запис · / — меню блоків») while the text has
 *   focus. Its height is always reserved, so it never covers the text, shifts the layout or leaves the field.
 * One view per mounted field, made once; a new `value` from outside is applied as the smallest edit, not by
 * rebuilding the view.
 */
export function MarkdownEditor({
  minHeight,
  ...options
}: MarkdownEditorOptions & {
  minHeight: string
}): ReactElement {
  const { maxLength } = options
  const { host, icons, viewRef, menu, shown, hintId, listKeys, onActive, anchor, close, dismiss } =
    useMarkdownEditor(options)
  return (
    <Popover open={shown} onOpenChange={(next) => !next && close()}>
      <PopoverAnchor virtualRef={anchor} />
      <div
        data-slot="markdown-editor"
        style={{ '--md-editor-min': minHeight } as CSSProperties}
        className={cn(
          // A Textarea's frame (docs/design-system.md → Формы): border-input + foreground/4, brighter on hover,
          // the ring while the text has focus.
          'group/md flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-input bg-foreground/4 text-lead leading-relaxed transition-[border-color,box-shadow,background-color] wrap-anywhere hover:border-foreground/40',
          'focus-within:border-ring focus-within:bg-card focus-within:ring-[3px] focus-within:ring-ring/25',
          'has-aria-invalid:border-destructive has-aria-invalid:ring-destructive/20'
        )}
      >
        <div ref={host} className="min-w-0" />
        {/* «[[» and «/» work in any text, but nothing said so. Inside the frame, under the text: under the field it
            hung out of a card whose last field it was. A click on it is a click on the empty end of the text.
            Two whole parts that wrap: in a narrow field the second one drops to a hidden line instead of being cut
            mid-word (the height stays one line). */}
        <p
          id={hintId}
          className="flex h-7 shrink-0 cursor-text flex-wrap content-start items-center gap-x-1 overflow-hidden px-4 pt-0.5 pb-1 text-meta whitespace-nowrap text-muted-foreground opacity-0 transition-opacity group-focus-within/md:opacity-100"
          onMouseDown={(e) => {
            e.preventDefault()
            const view = viewRef.current
            if (!view) return
            view.focus()
            view.dispatch({ selection: { anchor: view.state.doc.length }, scrollIntoView: true })
          }}
        >
          <span className="flex items-center gap-1">
            <Kbd>[[</Kbd> — посилання на запис
          </span>
          <span className="flex items-center gap-1">
            · <Kbd>/</Kbd> — меню блоків
          </span>
        </p>
      </div>
      <LinkChipIcons ref={icons} />
      <PopoverContent
        align="start"
        className="w-80 p-0"
        // Focus never leaves the text: the list is driven from the editor, a click must not blur it.
        onOpenAutoFocus={preventDefault}
        onCloseAutoFocus={preventDefault}
        onMouseDown={preventDefault}
        // Radix closes on Esc before the editor sees the key; the menu stays closed for this `/` or `[[`, and
        // Esc doesn't also leave the record's edit mode (Radix marks it handled).
        onEscapeKeyDown={dismiss}
      >
        {menu?.kind === 'slash' ? (
          <SlashMenuList
            query={menu.query}
            onRun={(command) => runSlashCommand(viewRef.current, command, maxLength)}
            keysRef={listKeys}
            onActive={onActive}
          />
        ) : menu?.kind === 'wiki' ? (
          <WikiMenuList
            query={menu.query}
            onPick={(item) => insertRecordLink(viewRef.current, item, maxLength)}
            onNothing={close}
            keysRef={listKeys}
            onActive={onActive}
          />
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
