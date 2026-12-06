import { CircleCheck, Eye, Trash2 } from 'lucide-react'
import type { Resume } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { defineRecordMenu } from '@/components/common/record-menu'
import { canPreviewResume } from './resume-file'

/**
 * A resume version's right click and «⋯»: Переглянути / Зробити поточною / Видалити версію. Not an entity of the
 * registry (no pins, no link); deleted for good together with its file, so it asks.
 */
export const resumeMenu = defineRecordMenu<Resume, { onPreview: () => void }>({
  title: (r) => r.title,
  useGroups(resume, { onPreview }) {
    const update = useApiMutation('jobs', 'updateResume')
    const remove = useApiMutation('jobs', 'removeResume', { successMessage: 'Версію видалено' })
    return {
      open: [canPreviewResume(resume) && { label: 'Переглянути', icon: Eye, run: onPreview }],
      state: [
        !resume.isCurrent && {
          label: 'Зробити поточною',
          icon: CircleCheck,
          run: () => update.mutate({ id: resume.id, patch: { isCurrent: true } })
        }
      ],
      danger: [
        {
          label: 'Видалити версію',
          icon: Trash2,
          destructive: true,
          confirm: {
            title: `Видалити «${resume.title}»?`,
            description:
              'Файл буде видалено з диска, у надісланих відгуках версію буде знято. Відновити не можна.',
            confirmLabel: 'Видалити'
          },
          run: () => remove.mutate(resume.id)
        }
      ]
    }
  }
})
