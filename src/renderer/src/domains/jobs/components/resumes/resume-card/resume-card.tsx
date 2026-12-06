import type { ReactElement } from 'react'
import type { JobBoard, Resume } from '@shared/domain/jobs'
import { fmtDateTime, fmtPercent } from '@/lib/format/format'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import type { RecordMenuBinding } from '@/components/common/record-menu'
import { ResumeActions } from '../resume-actions'
import { ResumeBoards } from '../resume-boards'
import { ResumeFileRow } from '../resume-file-row'

/** A resume version: name and «поточна», when and how it did, notes, its file and where it is uploaded. */
export function ResumeCard({
  resume,
  boards,
  onPreview,
  menu
}: {
  resume: Resume
  boards: JobBoard[]
  onPreview: () => void
  /** The version's menu (resumeMenu): right click and «⋯». */
  menu: RecordMenuBinding
}): ReactElement {
  const uploadedOn = new Map(resume.boards.map((b) => [b.boardId, b.uploadedAt]))
  const missing = boards.filter((b) => b.active && !uploadedOn.has(b.id))
  return (
    // «поточна» is the badge and the first place in the grid; no extra ring around the card.
    <RecordCard menu={menu}>
      <RecordCard.Title className="font-display text-heading font-normal">
        {resume.title}
        {resume.isCurrent && (
          <Badge variant="success" className="ml-2 align-middle">
            поточна
          </Badge>
        )}
      </RecordCard.Title>
      <RecordCard.Menu>
        <ResumeActions resume={resume} />
      </RecordCard.Menu>
      <RecordCard.Description>
        {fmtDateTime(resume.createdAt)}
        {resume.sent > 0 &&
          ` · надіслано ${resume.sent}, відповіли ${resume.replied} (${fmtPercent(resume.replyRate)})`}
      </RecordCard.Description>
      <RecordCard.Body className="mt-5 flex flex-col gap-4">
        {resume.changes && <p className="text-body whitespace-pre-wrap">{resume.changes}</p>}
        <ResumeFileRow resume={resume} onPreview={onPreview} />
        <ResumeBoards resume={resume} boards={boards} uploadedOn={uploadedOn} />
      </RecordCard.Body>
      <RecordCard.Badges>
        {resume.isCurrent && missing.length > 0 && (
          <Badge variant="warn" className="h-auto py-1 whitespace-normal">
            Залишилося оновити: {missing.map((b) => b.name).join(', ')}
          </Badge>
        )}
      </RecordCard.Badges>
    </RecordCard>
  )
}
