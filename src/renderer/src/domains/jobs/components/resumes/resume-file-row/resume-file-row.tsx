import type { ReactElement } from 'react'
import { Eye, FileText, FileUp } from 'lucide-react'
import type { Resume } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { fmtBytes } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFilePicker } from '../../../hooks/use-file-picker'

/** The version's file: its name (a PDF opens in the preview), size, «Відкрити», «Замінити / Прикріпити файл». */
export function ResumeFileRow({
  resume,
  onPreview
}: {
  resume: Resume
  onPreview: () => void
}): ReactElement {
  const replace = useApiMutation('jobs', 'replaceResumeFile', { successMessage: 'Файл замінено' })
  const picker = useFilePicker(
    (sources) => sources[0] && replace.mutate({ id: resume.id, source: sources[0] })
  )
  const isPdf = resume.mime === 'application/pdf' || /\.pdf$/i.test(resume.fileName)
  const viewable = !!resume.filePath && isPdf
  return (
    <div className="flex items-center gap-2 rounded-xl bg-card px-3 py-2">
      <FileText className="size-4 shrink-0 text-muted-foreground" />
      {viewable ? (
        // The name sits in its own span: truncate on the inline-flex button itself cut it mid-word without «…».
        <Button
          variant="link"
          className="min-w-0 flex-1 justify-start text-body font-normal"
          title={resume.fileName}
          onClick={onPreview}
        >
          <span className="truncate">{resume.fileName}</span>
        </Button>
      ) : (
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-body',
            !resume.filePath && 'text-muted-foreground'
          )}
        >
          {resume.fileName || 'Файл не прикріплено'}
        </span>
      )}
      {resume.size > 0 && (
        <span className="text-caption text-muted-foreground">{fmtBytes(resume.size)}</span>
      )}
      {viewable && (
        <Button variant="soft" size="xs" onClick={onPreview}>
          <Eye /> Відкрити
        </Button>
      )}
      {/* soft, not subtle: the file row is already bg-card, where subtle reads as bare text. */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="soft" size="xs" onClick={picker.open}>
            <FileUp /> {resume.filePath ? 'Замінити файл' : 'Прикріпити файл'}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {resume.filePath
            ? 'Замінити файл цієї версії (старий файл буде видалено)'
            : 'Прикріпити PDF або документ до цієї версії'}
        </TooltipContent>
      </Tooltip>
      {picker.input}
    </div>
  )
}
