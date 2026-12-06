import type { ReactElement } from 'react'
import { CircleCheck } from 'lucide-react'
import type { Resume } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { IconAction } from '@/components/common/actions/icon-action'

/**
 * The resume card's quick action beside «⋯»: «Зробити поточною», not on the current one. The rest (and deleting) is
 * the card's record menu (`resumeMenu`).
 */
export function ResumeActions({ resume }: { resume: Resume }): ReactElement | null {
  const update = useApiMutation('jobs', 'updateResume')
  if (resume.isCurrent) return null
  return (
    <IconAction
      label="Зробити поточною"
      onClick={() => update.mutate({ id: resume.id, patch: { isCurrent: true } })}
    >
      <CircleCheck />
    </IconAction>
  )
}
