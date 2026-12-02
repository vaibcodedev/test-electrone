import type { QuestionGroup } from '@shared/domain/jobs'
import { useApi } from '@/api/query'

/** Does each group have any question? One row per group, not the whole bank: a chip must not lead to an empty category. */
export function useGroupPresence(): Partial<Record<QuestionGroup, boolean>> {
  const { data: technical } = useApi('jobs', 'questions', {
    group: 'technical',
    limit: 1,
    offset: 0
  })
  const { data: nontechnical } = useApi('jobs', 'questions', {
    group: 'nontechnical',
    limit: 1,
    offset: 0
  })
  return {
    technical: technical && technical.length > 0,
    nontechnical: nontechnical && nontechnical.length > 0
  }
}
