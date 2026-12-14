import { useState, type ReactElement } from 'react'
import { Upload } from 'lucide-react'
import type { FileSource } from '@shared/domain/designs'
import { type Resume } from '@shared/domain/jobs'
import { emptyBaseOptions, useApi, useInPlaceApi } from '@/api/query'
import { useRouteBaseEmpty } from '@/components/common/feedback/page-skeleton'
import { LoadError } from '@/components/common/feedback/load-error'
import { EmptyState } from '@/components/common/feedback/empty-state'
import { CardSkeleton } from '@/components/common/feedback/card-skeleton'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'
import { useDelayedSkeleton } from '@/hooks/ui/use-skeleton'
import { api } from '@/api/client'
import { fileUrl } from '@/lib/platform/files'
import { useFileDrop, usePasteFiles } from '@/hooks/ui/use-file-drop'
import { cn } from '@/lib/utils'
import { Page, PageBody, PageHeader } from '@/components/layouts/page'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { bindMenu } from '@/components/common/record-menu'
import { resumeMenu } from '../model/resume-menu'
import { useFilePicker } from '../hooks/use-file-picker'
import { ResumeCard } from '../components/resumes/resume-card'
import { NewVersionDialog } from '../components/resumes/new-version-dialog'

/** Resume versions: files, what changed, where each version is uploaded, which one gets replies. */
export function ResumesPage(): ReactElement {
  // No résumés yet (the menu's counts): the empty state at once, no skeleton.
  const query = useInPlaceApi('jobs', 'resumes', undefined, emptyBaseOptions(useRouteBaseEmpty()))
  const { data: resumes = [], isLoading } = query
  const skeleton = useDelayedSkeleton(isLoading)
  const { data: boards = [] } = useApi('jobs', 'boards')
  const [pending, setPending] = useState<FileSource | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogKey, setDialogKey] = useState(0)
  const [preview, setPreview] = useState<Resume | null>(null)

  const openDialog = (source: FileSource | null): void => {
    setPending(source)
    setDialogKey((k) => k + 1)
    setDialogOpen(true)
  }
  const startUpload = (sources: FileSource[]): void => {
    if (sources[0]) openDialog(sources[0])
  }
  const picker = useFilePicker(startUpload)
  const { isOver, props } = useFileDrop(startUpload)
  usePasteFiles(startUpload, !dialogOpen)
  const suggested = `v${resumes.length + 1}`

  return (
    <Page>
      <PageHeader
        title="Резюме"
        subtitle="Кожне надсилання позначається версією — статистика покаже, яка частіше отримує відповіді."
        actions={
          <>
            <Button variant="soft" onClick={() => openDialog(null)}>
              Версія без файлу
            </Button>
            <Button variant="lime" onClick={picker.open}>
              <Upload /> Завантажити версію
            </Button>
            {picker.input}
          </>
        }
      />
      <PageBody>
        <div
          {...props}
          className={cn(
            'flex flex-col gap-3 rounded-3xl transition-colors',
            // The empty state is centred in the whole body, and the whole body takes a dropped file.
            !isLoading && !resumes.length && 'min-h-full',
            isOver && 'bg-lime-soft'
          )}
        >
          {query.failed ? (
            <LoadError title="Не вдалося завантажити резюме" onRetry={query.retry} />
          ) : skeleton ? (
            <SkeletonReveal className="grid grid-cols-1 gap-3 @2xl/page:grid-cols-2">
              <CardSkeleton height={260} />
              <CardSkeleton height={260} />
            </SkeletonReveal>
          ) : resumes.length === 0 ? (
            <EmptyState
              illustration="file"
              title="Резюме поки немає"
              hint="Перетягніть PDF або DOCX сюди, вставте через Ctrl+V або натисніть «Завантажити версію»."
              cta={{ label: 'Завантажити версію', icon: Upload, onClick: picker.open }}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 @2xl/page:grid-cols-2">
              {/* Current version first, then newest; the key changes with «current» so the moved card replays its entrance. */}
              {[...resumes]
                .sort(
                  (a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.createdAt - a.createdAt
                )
                .map((r) => (
                  <div key={`${r.id}:${r.isCurrent ? 'current' : 'old'}`} className="animate-enter">
                    <ResumeCard
                      resume={r}
                      boards={boards}
                      onPreview={() => setPreview(r)}
                      menu={bindMenu(resumeMenu, r, { onPreview: () => setPreview(r) })}
                    />
                  </div>
                ))}
            </div>
          )}
          {resumes.length > 0 && (
            <p className="text-caption text-muted-foreground">
              Перетягніть файл сюди, щоб додати нову версію.
            </p>
          )}
        </div>
      </PageBody>
      <NewVersionDialog
        key={dialogKey}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        source={pending}
        suggestedTitle={suggested}
      />
      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="flex h-[85vh] flex-col gap-3 rounded-3xl sm:max-w-215">
          <DialogHeader>
            <DialogTitle>{preview?.title}</DialogTitle>
          </DialogHeader>
          {/* Only PDFs are shown inline; any other file opens in its own app (never rendered as a page here). */}
          {preview?.filePath && /\.pdf$/i.test(preview.fileName ?? preview.filePath) ? (
            <iframe
              title={preview.fileName}
              src={fileUrl(preview.filePath)}
              className="min-h-0 w-full flex-1 rounded-2xl border-0 bg-white"
            />
          ) : (
            preview?.filePath && (
              <EmptyState
                title="Перегляд доступний лише для PDF"
                hint="Інші формати відкриваються в типовій програмі."
                cta={{
                  label: 'Відкрити файл',
                  onClick: () => void api.files.openPath(preview.filePath!)
                }}
              />
            )
          )}
        </DialogContent>
      </Dialog>
    </Page>
  )
}
