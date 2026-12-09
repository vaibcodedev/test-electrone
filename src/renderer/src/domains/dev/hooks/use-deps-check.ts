import { useApiMutation } from '@/api/query'

export interface DepsCheck {
  check: () => void
  checking: boolean
  /** Why the last check failed, said beside the button (not a toast): no npm, no network, no package.json. */
  error: string | null
}

/** «Перевірити залежності» of a project: npm takes seconds, the answer stays on the project (DevProject.deps). */
export function useDepsCheck(projectId: string): DepsCheck {
  const run = useApiMutation('devProjects', 'checkDeps', { silent: true })
  return {
    check: () => run.mutate(projectId),
    checking: run.isPending,
    error: run.isError ? run.error.message : null
  }
}
