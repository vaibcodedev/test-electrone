import { type ReactElement } from 'react'
import { CircleCheck, Eye, FileText, FileUp, Trash2 } from 'lucide-react'
import { type JobBoard, type Resume } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { fmtBytes, fmtDateTime, fmtDay, fmtPercent } from '@/lib/format/format'
import { cn } from '@/lib/utils'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useFilePicker } from '../../hooks/use-file-picker'

export function ResumeCard({
  resume,
  boards,
  onPreview
}: {
  resume: Resume
  boards: JobBoard[]
  onPreview: () => void
}): ReactElement {
  const update = useApiMutation('jobs', 'updateResume')
  const replace = useApiMutation('jobs', 'replaceResumeFile', { successMessage: 'Файл замінено' })
  const remove = useApiMutation('jobs', 'removeResume', { successMessage: 'Версію видалено' })
  const setUploaded = useApiMutation('jobs', 'setResumeUploaded')
  const picker = useFilePicker(
    (sources) => sources[0] && replace.mutate({ id: resume.id, source: sources[0] })
  )
  const uploadedOn = new Map(resume.boards.map((b) => [b.boardId, b.uploadedAt]))
  const missing = boards.filter((b) => b.active && !uploadedOn.has(b.id))
  const isPdf = resume.mime === 'application/pdf' || /\.pdf$/i.test(resume.fileName)

  return (
    // «поточна» is the badge and the first place in the grid; no extra ring around the card.
    <Card>
      <CardHeader>
        <CardTitle className="font-display flex items-center gap-2 text-heading font-normal text-foreground">
          {resume.title}
          {resume.isCurrent && <Badge variant="success">поточна</Badge>}
        </CardTitle>
        <CardDescription>
          {fmtDateTime(resume.createdAt)}
          {resume.sent > 0 &&
            ` · надіслано ${resume.sent}, відповіли ${resume.replied} (${fmtPercent(resume.replyRate)})`}
        </CardDescription>
        <CardAction className="flex gap-1">
          {!resume.isCurrent && (
            <IconAction
              label="Зробити поточною"
              onClick={() => update.mutate({ id: resume.id, patch: { isCurrent: true } })}
            >
              <CircleCheck />
            </IconAction>
          )}
          <Confirm
            title={`Видалити «${resume.title}»?`}
            description="Файл буде видалено з диска, у надісланих відгуках версію буде знято. Відновити не можна."
            confirmLabel="Видалити"
            onConfirm={() => remove.mutate(resume.id)}
          >
            <IconAction label="Видалити версію">
              <Trash2 />
            </IconAction>
          </Confirm>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {resume.changes && <p className="text-body whitespace-pre-wrap">{resume.changes}</p>}
        <div className="flex items-center gap-2 rounded-xl bg-card px-3 py-2">
          <FileText className="size-4 shrink-0 text-muted-foreground" />
          {resume.filePath && isPdf ? (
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
          {resume.filePath && isPdf && (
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
        <div className="flex flex-col gap-2">
          <span className="text-caption font-medium text-muted-foreground">
            Де завантажено цю версію
          </span>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {boards.map((b) => {
              const id = `rb-${resume.id}-${b.id}`
              const at = uploadedOn.get(b.id)
              return (
                <div key={b.id} className="flex items-center gap-2">
                  <Checkbox
                    id={id}
                    checked={!!at}
                    onCheckedChange={(v) =>
                      setUploaded.mutate({
                        resumeId: resume.id,
                        boardId: b.id,
                        uploaded: v === true
                      })
                    }
                  />
                  <Label htmlFor={id} className="text-body font-normal text-foreground">
                    {b.name}
                    {at && (
                      <span className="ml-1 text-meta text-muted-foreground">{fmtDay(at)}</span>
                    )}
                  </Label>
                </div>
              )
            })}
          </div>
        </div>
      </CardContent>
      {resume.isCurrent && missing.length > 0 && (
        <CardFooter>
          <Badge variant="warn" className="h-auto py-1 whitespace-normal">
            Залишилося оновити: {missing.map((b) => b.name).join(', ')}
          </Badge>
        </CardFooter>
      )}
    </Card>
  )
}
