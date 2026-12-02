/**
 * Autosaving field primitives shared by the text-knowledge modules
 * (Claude, snippets, libraries, fixes, bookmarks). All built on shadcn
 * (Input, Textarea, Select) inside the common Field + common MarkdownField/CodeEditor.
 * Each field keeps a local draft and saves itself after typing stops (useAutosave).
 * Key the detail by entity id so pending edits flush to the right record when switching items.
 *
 * The fields have a file each (components/editor); this entry keeps the path other modules import
 * (they move to components/common at stage 4 of план.md §24).
 */
export { EditorStack } from './components/editor/editor-stack'
export { AutoTitle } from './components/editor/auto-title'
export { AutoMarkdown } from './components/editor/auto-markdown'
export { AutoCode } from './components/editor/auto-code'
export { TextareaBlock } from './components/editor/textarea-block'
export { InputField } from './components/editor/input-field'
export { EnumSelect } from './components/editor/enum-select'
export { LanguageSuggestion } from './components/editor/language-suggestion'

/**
 * Labelled field: the common Field under the name the knowledge modules already use, so the counter
 * («1 600 / 2 000», warn from 90%) and the hidden-in-view error behave the same in every record.
 */
export { Field as Block } from '@/components/common/form/field'
