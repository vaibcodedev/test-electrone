import { type ReactElement } from 'react'
import { useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { SkeletonReveal } from '@/components/common/feedback/skeleton-reveal'
import { guardSheet, useModeRef } from '@/components/common/record/detail-pane'
import { ApplicationEditor } from '../application-editor'
import { EditorSkeleton } from '../editor-skeleton'
import { MissingApplication } from '../missing-application'

/** Right-side vacancy editor, opened by ?open=<id>. */
export function ApplicationEditorSheet({
  applicationId,
  onClose
}: {
  applicationId: string | null
  onClose: () => void
}): ReactElement {
  const record = useInPlaceApi('jobs', 'get', applicationId ?? '', { enabled: !!applicationId })
  const { data: application, isLoading } = record
  const modeRef = useModeRef()
  const guard = guardSheet(modeRef, onClose)
  return (
    <Sheet open={!!applicationId} onOpenChange={guard.onOpenChange}>
      <SheetContent
        onEscapeKeyDown={guard.onEscapeKeyDown}
        side="right"
        showCloseButton={false}
        className="w-full gap-0 p-0 sm:max-w-165"
      >
        {application && application.id === applicationId ? (
          <ApplicationEditor
            key={application.id}
            application={application}
            onClose={onClose}
            modeRef={modeRef}
          />
        ) : (
          <>
            <SheetTitle className="sr-only">Вакансія</SheetTitle>
            <SheetDescription className="sr-only">
              {record.failed ? 'Помилка' : isLoading ? 'Завантаження' : 'Вакансію не знайдено'}
            </SheetDescription>
            {record.failed ? (
              <RecordLoadError onRetry={record.retry} onClose={onClose} />
            ) : isLoading ? (
              <SkeletonReveal>
                <EditorSkeleton />
              </SkeletonReveal>
            ) : (
              <MissingApplication onClose={onClose} />
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
