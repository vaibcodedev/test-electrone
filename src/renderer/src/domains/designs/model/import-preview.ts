import type { FileSource } from '@shared/domain/designs'

/** One picture or video about to be added, as the preview shows it. */
export interface ImportPreviewItem {
  url: string
  name: string
  video: boolean
  /** «1440 × 900 · PNG · 412 КБ» — what the person is about to add. */
  meta: string
}

/** What «Додати» would import: these bytes exactly, and their previews. */
export interface ImportBatch {
  sources: FileSource[]
  previews: ImportPreviewItem[]
}

/** What the preview dialog needs from useImportPreview. */
export interface ImportPreviewDialogProps {
  /** The batch on screen: kept through the exit animation after it was dropped. */
  shown: ImportBatch | null
  open: boolean
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}
