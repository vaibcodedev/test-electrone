import { memo, useMemo, useRef, useState, type ReactElement } from 'react'
import { Braces, Copy, FileJson, FileUp, TriangleAlert } from 'lucide-react'
import { IMPORT_DEFS, IMPORT_MAX_ITEMS, importPrompt, type ImportKind } from '@shared/domain/import'
import { copyText } from '@/components/common/actions/copy-text'
import { fmtNumber, plural } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { MAX_FILE_BYTES, unknownKeyLines } from './import-dialog-model'
import { useImportDialog, type ImportTab } from './use-import-dialog'

/**
 * «Імпорт з JSON» for any kind from IMPORT_DEFS: paste text (or an AI answer) or pick/drop a .json file,
 * copy a ready AI prompt, see a preview or a clear error, then import everything at once.
 * `onImported(firstId)` lets the page open the first created record.
 */
export function ImportDialog({
  kind,
  open,
  onOpenChange,
  onImported
}: {
  kind: ImportKind
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported?: (firstId: string | undefined) => void
}): ReactElement {
  const def = IMPORT_DEFS[kind]
  const close = (): void => onOpenChange(false)
  const { raw, setRaw, tab, setTab, fileName, setFileName, busy, parsed, readFile, drop, submit } =
    useImportDialog({ kind, open, close, onImported })
  const fileInput = useRef<HTMLInputElement>(null)
  const exampleJson = useMemo(() => JSON.stringify(def.example, null, 2), [def])

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Імпорт з JSON — {def.label}</DialogTitle>
          <DialogDescription>
            {def.hint} Скопіюйте промт, вставте в Claude чи ChatGPT, опишіть задачу — і вставте
            відповідь або файл сюди.
          </DialogDescription>
        </DialogHeader>

        <DialogBody className="flex flex-col gap-4">
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button
              variant="subtle"
              size="sm"
              onClick={() => void copyText(importPrompt(kind), 'Промт скопійовано')}
            >
              <Copy /> Скопіювати промт для ШІ
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setTab('text')
                setRaw(exampleJson)
              }}
            >
              <Braces /> Вставити приклад
            </Button>
          </div>

          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as ImportTab)}
            className="shrink-0 gap-3"
          >
            <TabsList className="w-fit">
              <TabsTrigger value="text">Текст</TabsTrigger>
              <TabsTrigger value="file">Файл</TabsTrigger>
            </TabsList>
            <TabsContent value="text">
              <Textarea
                value={raw}
                onChange={(e) => {
                  setRaw(e.target.value)
                  setFileName(null)
                }}
                placeholder={
                  exampleJson.length > 400 ? `${exampleJson.slice(0, 400)}…` : exampleJson
                }
                aria-label="JSON для імпорту"
                // The same 2 MB as a file: a pasted text is no smaller a risk.
                maxLength={MAX_FILE_BYTES}
                aria-invalid={parsed?.ok === false || undefined}
                className="max-h-[max(12rem,30vh)] min-h-48 font-mono text-caption"
              />
            </TabsContent>
            <TabsContent value="file">
              <div
                {...drop.props}
                className={cn(
                  'flex min-h-40 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-foreground/15 p-6 text-center transition-colors',
                  drop.isOver && 'border-chart-1 bg-foreground/4'
                )}
              >
                <FileJson className="size-6 text-muted-foreground" />
                <p className="text-body">{fileName ?? 'Перетягніть сюди .json файл'}</p>
                <p className="text-caption text-muted-foreground">
                  до 2 МБ, до {IMPORT_MAX_ITEMS} записів
                </p>
                <Button variant="subtle" size="sm" onClick={() => fileInput.current?.click()}>
                  <FileUp /> Вибрати файл
                </Button>
                <input
                  ref={fileInput}
                  type="file"
                  accept=".json,application/json,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    void readFile(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </div>
            </TabsContent>
          </Tabs>

          {parsed?.ok === false && <p className="text-caption text-destructive">{parsed.error}</p>}
          {parsed?.ok && (
            <div className="flex shrink-0 flex-col gap-2 rounded-2xl bg-surface p-3">
              <div className="text-body font-semibold">
                Готово до імпорту: {parsed.count} {plural(parsed.count, def.forms)}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {parsed.titles.slice(0, 8).map((t, i) => (
                  <Badge key={i} variant="soft" truncate className="max-w-64">
                    {t}
                  </Badge>
                ))}
                {parsed.titles.length > 8 && (
                  <Badge variant="soft">ще {fmtNumber(parsed.titles.length - 8)}</Badge>
                )}
              </div>
            </div>
          )}
          {parsed?.ok && parsed.unknown.length > 0 && (
            <Alert variant="warn" role="status" className="shrink-0">
              <TriangleAlert />
              <AlertTitle>Невідомі поля пропущено</AlertTitle>
              <AlertDescription>
                <ul className="flex flex-col gap-0.5">
                  {unknownKeyLines(parsed.unknown).map((line) => (
                    <li key={line} className="break-all">
                      {line}
                    </li>
                  ))}
                </ul>
                <p>
                  Інші поля імпортуються як звичайно. Якщо пропущене поле потрібне — звірте назву з
                  прикладом: можливо, в ній помилка.
                </p>
              </AlertDescription>
            </Alert>
          )}
        </DialogBody>

        <DialogFooter>
          <Button variant="soft" onClick={close}>
            Скасувати
          </Button>
          <Button variant="lime" disabled={!parsed?.ok || busy} onClick={() => void submit()}>
            {parsed?.ok ? `Імпортувати ${parsed.count}` : 'Імпортувати'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** «Імпорт з JSON» header button + its dialog. Sits left of the page's primary (lime) button. */
export const ImportButton = memo(function ImportButton({
  kind,
  onImported
}: {
  kind: ImportKind
  onImported?: (firstId: string | undefined) => void
}): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)}>
        <FileJson /> Імпорт з JSON
      </Button>
      <ImportDialog kind={kind} open={open} onOpenChange={setOpen} onImported={onImported} />
    </>
  )
})
