import type { ReactElement } from 'react'
import type { JobBoard, Resume } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { fmtDay } from '@/lib/format/format'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

/** «Де завантажено цю версію»: a checkbox per job site, the day it was uploaded beside the name. */
export function ResumeBoards({
  resume,
  boards,
  uploadedOn
}: {
  resume: Resume
  boards: JobBoard[]
  uploadedOn: Map<string, number>
}): ReactElement {
  const setUploaded = useApiMutation('jobs', 'setResumeUploaded')
  return (
    <div className="flex flex-col gap-2">
      <span className="text-caption font-medium text-muted-foreground">
        Де завантажено цю версію
      </span>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {boards.map((b) => {
          const id = `rb-${resume.id}-${b.id}`
          const at = uploadedOn.get(b.id)
          return (
            <div key={b.id} className="flex min-h-8 items-center gap-2">
              <Checkbox
                id={id}
                checked={!!at}
                onCheckedChange={(v) =>
                  setUploaded.mutate({ resumeId: resume.id, boardId: b.id, uploaded: v === true })
                }
              />
              <Label htmlFor={id} className="text-body font-normal text-foreground">
                {b.name}
                {at && <span className="ml-1 text-meta text-muted-foreground">{fmtDay(at)}</span>}
              </Label>
            </div>
          )
        })}
      </div>
    </div>
  )
}
