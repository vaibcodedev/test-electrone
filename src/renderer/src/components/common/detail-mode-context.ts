// Stable import path for the view/edit mode: the model (context, hooks) and the EditableScope component live
// in their own files so fast refresh keeps working; shadcn wrappers in `components/ui` import from here.
export { DetailModeContext, useDetailMode, useReadOnly, type DetailMode } from './detail-mode-model'
export { EditableScope } from './editable-scope'
