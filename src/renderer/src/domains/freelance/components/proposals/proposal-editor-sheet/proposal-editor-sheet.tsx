import { type Platform } from '@shared/domain/freelance'
import { useInPlaceApi } from '@/api/query'
import { RecordLoadError } from '@/components/common/feedback/record-load-error'
import { guardSheet, useModeRef } from '@/components/common/record/detail-pane'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { ProposalEditor } from '../proposal-editor'

/** Right-side proposal editor, opened by ?open=<id>. */
export function ProposalEditorSheet({
  proposalId,
  platform,
  onClose
}: {
  proposalId: string | null
  platform: Platform
  onClose: () => void
}): React.ReactElement {
  const record = useInPlaceApi('proposals', 'get', proposalId ?? '', { enabled: !!proposalId })
  const proposal = record.data
  const modeRef = useModeRef()
  const guard = guardSheet(modeRef, onClose)
  return (
    <Sheet open={!!proposalId} onOpenChange={guard.onOpenChange}>
      <SheetContent
        onEscapeKeyDown={guard.onEscapeKeyDown}
        side="right"
        showCloseButton={false}
        className="w-full gap-0 p-0 sm:max-w-160"
      >
        {proposal && proposal.id === proposalId ? (
          <ProposalEditor
            key={proposal.id}
            proposal={proposal}
            platform={platform}
            onClose={onClose}
            modeRef={modeRef}
          />
        ) : (
          <>
            <SheetTitle className="sr-only">Відгук</SheetTitle>
            <SheetDescription className="sr-only">
              {record.failed ? 'Помилка' : 'Завантаження'}
            </SheetDescription>
            {record.failed && <RecordLoadError onRetry={record.retry} onClose={onClose} />}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
