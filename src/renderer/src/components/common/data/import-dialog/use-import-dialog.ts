import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { IMPORT_DEFS, type ImportKind } from '@shared/domain/import'
import { api } from '@/api/client'
import { invalidateAll } from '@/api/query'
import { reportError } from '@/api/errors'
import { plural } from '@/lib/format/format'
import { useResetOnOpen } from '@/hooks/form/use-open-session'
import { useDroppedFiles } from '@/hooks/ui/use-file-drop'
import { MAX_FILE_BYTES, parseImport, unknownKeyNames, type Parsed } from './import-dialog-model'

export type ImportTab = 'text' | 'file'

/** State of the «Імпорт з JSON» dialog: the text, its preview, reading a file and running the import. */
export function useImportDialog({
  kind,
  open,
  close,
  onImported
}: {
  kind: ImportKind
  open: boolean
  close: () => void
  onImported?: (firstId: string | undefined) => void
}): {
  raw: string
  setRaw: (raw: string) => void
  tab: ImportTab
  setTab: (tab: ImportTab) => void
  fileName: string | null
  setFileName: (name: string | null) => void
  busy: boolean
  parsed: Parsed
  readFile: (file: File | undefined) => Promise<void>
  drop: ReturnType<typeof useDroppedFiles>
  submit: () => Promise<void>
} {
  const def = IMPORT_DEFS[kind]
  const [raw, setRaw] = useState('')
  const [tab, setTab] = useState<ImportTab>('text')
  const [fileName, setFileName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const parsed = useMemo(() => parseImport(kind, raw), [kind, raw])

  // Every opening starts clean, whatever way it was left («Скасувати», Esc, ✕, after import). Reset on opening,
  // not on closing: the closing dialog keeps its text through the exit motion.
  useResetOnOpen(open, () => {
    setRaw('')
    setFileName(null)
    setTab('text')
  })

  const readFile = async (file: File | undefined): Promise<void> => {
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      toast.error('Файл завеликий — максимум 2 МБ')
      return
    }
    try {
      const text = await file.text()
      setFileName(file.name)
      setRaw(text)
    } catch (e) {
      toast.error(
        'Не вдалося прочитати файл. Перевірте, що це текстовий .json, і спробуйте ще раз.'
      )
      reportError(e, 'import:readFile')
    }
  }
  const drop = useDroppedFiles((files) => void readFile(files[0]))

  const submit = async (): Promise<void> => {
    if (!parsed?.ok) return
    setBusy(true)
    try {
      const res = await api.importer.run({ kind, payload: parsed.data })
      invalidateAll()
      const skipped = res.skipped ? `. Пропущено дублікатів: ${res.skipped}` : ''
      const unknown = parsed.unknown.length
        ? { description: `Невідомі поля пропущено: ${unknownKeyNames(parsed.unknown)}` }
        : undefined
      toast.success(
        `Імпортовано ${res.created} ${plural(res.created, def.forms)}${skipped}`,
        unknown
      )
      close()
      onImported?.(res.firstId)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return {
    raw,
    setRaw,
    tab,
    setTab,
    fileName,
    setFileName,
    busy,
    parsed,
    readFile,
    drop,
    submit
  }
}
