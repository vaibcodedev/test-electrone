import { useApi } from '@/api/query'

/** AI is on and set up: only then the buttons show (like «Запропонувати мітки»). */
export function usePlanAiReady(): boolean {
  const { data } = useApi('ai', 'status')
  return !!data?.ready
}
