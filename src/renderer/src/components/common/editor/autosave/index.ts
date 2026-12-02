/**
 * Autosaving field primitives shared by the text-knowledge domains (claude, snippets, libraries,
 * fixes, bookmarks…). All built on shadcn (Input, Textarea, Select) inside the common Field +
 * MarkdownField/CodeEditor. Each field keeps a local draft and saves itself after typing stops
 * (useAutosave). Key the detail by entity id so pending edits flush to the right record.
 */
export { EditorStack } from './editor-stack'
export { AutoTitle } from './auto-title'
export { AutoMarkdown } from './auto-markdown'
export { AutoCode } from './auto-code'
export { TextareaBlock } from './textarea-block'
export { InputField } from './input-field'
export { EnumSelect } from './enum-select'
export { LanguageSuggestion } from './language-suggestion'
