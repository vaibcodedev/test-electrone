import { EditorState } from '@codemirror/state'
import { EditorView, Prec, keymap, type Extension } from '@uiw/react-codemirror'
import { createTheme } from '@uiw/codemirror-themes'
import { tags as t } from '@lezer/highlight'
import { javascript } from '@codemirror/lang-javascript'
import { css } from '@codemirror/lang-css'
import { html } from '@codemirror/lang-html'
import { json } from '@codemirror/lang-json'
import { markdown } from '@codemirror/lang-markdown'
import { sql } from '@codemirror/lang-sql'
import { StreamLanguage } from '@codemirror/language'
import { shell } from '@codemirror/legacy-modes/mode/shell'
import type { CodeLanguage } from '@/lib/format/code-language'

/** The CodeMirror language of a code field. */
export function languageExtension(lang: CodeLanguage): Extension[] {
  switch (lang) {
    case 'typescript':
      return [javascript({ typescript: true })]
    case 'tsx':
      return [javascript({ typescript: true, jsx: true })]
    case 'jsx':
    case 'javascript':
      return [javascript({ jsx: true })]
    case 'css':
      return [css()]
    case 'html':
    case 'liquid':
      return [html()]
    case 'json':
      return [json()]
    case 'markdown':
      return [markdown()]
    case 'sql':
      return [sql()]
    case 'bash':
      return [StreamLanguage.define(shell)]
    default:
      return []
  }
}

/** One theme for both modes: code always sits on an ink surface. Colours come from code.css variables. */
export const vaultTheme = createTheme({
  theme: 'dark',
  settings: {
    background: 'var(--code-bg)',
    foreground: 'var(--code-fg)',
    caret: 'var(--lime)',
    selection: 'var(--code-selection)',
    selectionMatch: 'var(--code-selection)',
    lineHighlight: 'var(--code-line)',
    gutterBackground: 'var(--code-bg)',
    gutterForeground: 'var(--code-muted)',
    gutterBorder: 'transparent',
    fontFamily: 'var(--font-mono)'
  },
  styles: [
    {
      tag: [t.comment, t.lineComment, t.blockComment],
      color: 'var(--code-muted)',
      fontStyle: 'italic'
    },
    {
      tag: [t.keyword, t.controlKeyword, t.moduleKeyword, t.operatorKeyword, t.bool, t.null],
      color: 'var(--code-keyword)'
    },
    { tag: [t.string, t.special(t.string), t.regexp], color: 'var(--code-string)' },
    { tag: [t.number], color: 'var(--code-number)' },
    { tag: [t.function(t.variableName), t.function(t.propertyName)], color: 'var(--code-fn)' },
    { tag: [t.typeName, t.className, t.tagName], color: 'var(--code-type)' },
    { tag: [t.attributeName, t.propertyName], color: 'var(--code-attr)' },
    { tag: [t.heading], color: 'var(--code-keyword)', fontWeight: '600' },
    { tag: [t.link, t.url], color: 'var(--code-fn)', textDecoration: 'underline' },
    // Tags used by css / html / json / sql / markdown / shell, so each language actually looks different.
    {
      tag: [t.atom, t.unit, t.color, t.constant(t.variableName), t.list],
      color: 'var(--code-number)'
    },
    {
      tag: [t.definition(t.variableName), t.definition(t.propertyName), t.labelName],
      color: 'var(--code-fn)'
    },
    { tag: [t.special(t.variableName), t.self, t.namespace], color: 'var(--code-attr)' },
    {
      tag: [t.operator, t.derefOperator, t.compareOperator, t.arithmeticOperator],
      color: 'var(--code-keyword)',
      opacity: '0.8'
    },
    { tag: [t.punctuation, t.separator, t.bracket, t.angleBracket], color: 'var(--code-muted)' },
    { tag: [t.meta, t.processingInstruction, t.documentMeta], color: 'var(--code-muted)' },
    { tag: [t.monospace, t.escape], color: 'var(--code-string)' },
    { tag: [t.quote], color: 'var(--code-muted)', fontStyle: 'italic' },
    { tag: [t.emphasis], fontStyle: 'italic' },
    { tag: [t.strong], fontWeight: '700' },
    { tag: [t.invalid], color: 'var(--code-invalid)' }
  ]
})

export const baseTheme = EditorView.theme({
  // The caption role (13px): code follows the type tokens, never drops under the 12px floor.
  '&': { fontSize: 'var(--text-caption)' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.65' },
  '.cm-content': { padding: '14px 0' },
  // The same 16px text inset as the markdown field and the other inputs; next to line numbers the gutter already
  // provides the space, so the line keeps the default 6px there.
  '.cm-line': { padding: '0 16px' },
  '.cm-gutters ~ .cm-content .cm-line': { paddingLeft: '6px' },
  // Gutter width in `ch`: it follows the real mono font. Measured in px it was computed with the fallback font
  // before JetBrains Mono loaded, and wider digits got clipped at the left edge.
  '.cm-gutters': { paddingLeft: '8px' },
  '.cm-lineNumbers .cm-gutterElement': { minWidth: '3ch', padding: '0 10px 0 2px' },
  '&.cm-focused': { outline: 'none' },
  // Active line only while editing: an unfocused editor (e.g. an empty field) shows no stray stripe.
  '&:not(.cm-focused) .cm-activeLine, &:not(.cm-focused) .cm-activeLineGutter': {
    backgroundColor: 'transparent'
  },
  '.cm-placeholder': { color: 'var(--code-muted)' }
})

/**
 * Only typing, paste and drop are stopped at the limit: deleting from a doc that is already too long, and value
 * updates from outside (the record itself), must always go through.
 */
export function lengthFilter(maxLength: number): Extension {
  return EditorState.changeFilter.of(
    (tr) =>
      !tr.docChanged ||
      tr.newDoc.length <= maxLength ||
      tr.newDoc.length <= tr.startState.doc.length ||
      !(tr.isUserEvent('input') || tr.isUserEvent('paste') || tr.isUserEvent('drop'))
  )
}

/** Keys that don't end «Tab leaves the editor» (a Shift+Tab is Shift, then Tab). */
const KEEPS_RELEASE = new Set(['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'])

/**
 * Tab indents in a code field, so the keyboard could not leave it, and Esc asked «Зберегти зміни?» at once. Now the
 * first Esc hands Tab back to the page (Tab / Shift+Tab move to the next control) until another key is typed or the
 * field is left; the second Esc goes on to the record (leaves editing). A read-only field takes no Tab: Esc passes.
 */
export function escapeReleasesTab(): Extension {
  let released = false
  const keep = (view: EditorView): void => {
    released = false
    view.setTabFocusMode(false)
  }
  return [
    Prec.highest(
      keymap.of([
        {
          key: 'Escape',
          run: (view) => {
            if (released || view.state.readOnly) return false
            released = true
            view.setTabFocusMode(true)
            return true
          }
        }
      ])
    ),
    EditorView.domEventHandlers({
      keydown: (e, view) => {
        if (released && !KEEPS_RELEASE.has(e.key)) keep(view)
        return false
      },
      blur: (_e, view) => {
        if (released) keep(view)
        return false
      }
    })
  ]
}
