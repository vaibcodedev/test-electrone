import type { ReactElement } from 'react'
import { CircleCheck, Trash2 } from 'lucide-react'
import type { Resume } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { Confirm } from '@/components/common/feedback/confirm'
import { IconAction } from '@/components/common/actions/icon-action'

/** The resume card's corner: «Зробити поточною» (not on the current one) and «Видалити версію» (asked first). */
export function ResumeActions({ resume }: { resume: Resume }): ReactElement {
  const update = useApiMutation('jobs', 'updateResume')
  const remove = useApiMutation('jobs', 'removeResume', { successMessage: 'Версію видалено' })
  return (
    <>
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
    </>
  )
}
