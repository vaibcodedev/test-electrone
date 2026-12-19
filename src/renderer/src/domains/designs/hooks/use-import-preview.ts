import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { FileSource } from '@shared/domain/designs'
import { api } from '@/api/client'
import { isVideoPath, toFileSources } from '@/lib/platform/files'
import { fmtBytes } from '@/lib/format/format'
import { reportError } from '@/api/errors'
import type { ImportBatch, ImportPreviewDialogProps } from '../model/import-preview'

const kindOf = (mime: string, name: string): string =>
  (mime.split('/')[1] || name.split('.').pop() || '').toUpperCase()

/** Width × height of a picture behind an object URL (the clipboard path gets them from main). */
const sizeOf = (url: string): Promise<string> =>
  new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(`${img.naturalWidth} × ${img.naturalHeight}`)
    img.onerror = () => resolve('')
    img.src = url
  })

/**
 * «З буфера» and Ctrl+V ask before adding: the picture is shown with its size, «Додати» imports exactly
 * these bytes (the clipboard may change meanwhile), «Скасувати» drops them. Drag-and-drop stays instant —
 * there the person already sees what they drop. The page draws `dialog` with ImportPreviewDialog.
 */
export function useImportPreview(
  importSources: (sources: FileSource[]) => Promise<void>,
  confirmLabel: string
): {
  fromClipboard: () => Promise<void>
  fromFiles: (files: File[]) => Promise<void>
  dialog: ImportPreviewDialogProps
} {
  const [pending, setPending] = useState<ImportBatch | null>(null)
  // The last batch stays during the exit animation; its object URLs are released after that.
  const [shown, setShown] = useState<ImportBatch | null>(null)
  if (pending && pending !== shown) setShown(pending)
  useEffect(() => {
    if (pending || !shown) return
    const t = setTimeout(() => {
      shown.previews.forEach((p) => URL.revokeObjectURL(p.url))
      setShown(null)
    }, 300)
    return () => clearTimeout(t)
  }, [pending, shown])

  // One function each for the hook's life (they only set state): the header buttons holding them are kept.
  const fromClipboard = useCallback(async (): Promise<void> => {
    try {
      const image = await api.files.clipboardImage()
      if (!image) {
        toast.error('У буфері обміну немає картинки — скопіюйте її або зробіть скриншот')
        return
      }
      const ext = image.mime.split('/')[1] || 'png'
      const name = `clipboard.${ext}`
      // A copy backed by a plain ArrayBuffer: what Blob and the import's bytes source accept.
      const data = new Uint8Array(image.data)
      const url = URL.createObjectURL(new Blob([data], { type: image.mime }))
      const size = image.width && image.height ? `${image.width} × ${image.height}` : ''
      setPending({
        // «clipboard» as the name: the design gets no title and is named «Знімок …» like a pasted screenshot.
        sources: [{ kind: 'bytes', name, mime: image.mime, data }],
        previews: [
          {
            url,
            name,
            video: false,
            meta: [size, kindOf(image.mime, name), fmtBytes(data.byteLength)]
              .filter(Boolean)
              .join(' · ')
          }
        ]
      })
    } catch (e) {
      reportError(e, 'designs:clipboard-preview')
      toast.error((e as Error).message)
    }
  }, [])

  const fromFiles = useCallback(async (files: File[]): Promise<void> => {
    if (!files.length) return
    const previews = await Promise.all(
      files.map(async (f) => {
        const url = URL.createObjectURL(f)
        const video = f.type.startsWith('video/') || isVideoPath(f.name)
        const size = video ? '' : await sizeOf(url)
        return {
          url,
          name: f.name,
          video,
          meta: [size, kindOf(f.type, f.name), fmtBytes(f.size)].filter(Boolean).join(' · ')
        }
      })
    )
    setPending({ sources: await toFileSources(files), previews })
  }, [])

  const dialog: ImportPreviewDialogProps = {
    shown,
    open: !!pending,
    confirmLabel,
    onCancel: () => setPending(null),
    onConfirm: () => {
      const batch = pending
      setPending(null)
      if (batch) void importSources(batch.sources)
    }
  }
  return { fromClipboard, fromFiles, dialog }
}
