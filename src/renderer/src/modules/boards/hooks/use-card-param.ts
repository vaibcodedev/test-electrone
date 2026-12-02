import { useCallback } from 'react'
import { useSearchParams } from 'react-router'

/** The card open in the side sheet lives in the URL (?card=<id>) so links and search can deep-link to it. */
export function useCardParam(): [string | null, (id: string | null) => void] {
  const [params, setParams] = useSearchParams()
  const card = params.get('card')
  const setCard = useCallback(
    (id: string | null) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (id) next.set('card', id)
          else next.delete('card')
          return next
        },
        { replace: true }
      ),
    [setParams]
  )
  return [card, setCard]
}
