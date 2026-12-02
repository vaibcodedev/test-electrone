import { useApi } from '@/lib/query'

/**
 * The person's own situations that templates use. Only suggestions: if they fail to load (a main from before the
 * method, until dev restarts) the built-in ones are still offered — logged, no toast.
 */
export function useOwnSituations(): string[] {
  const { data = NO_SITUATIONS } = useApi('templates', 'situations', undefined, {
    meta: { inlineError: true }
  })
  return data
}
const NO_SITUATIONS: string[] = []
