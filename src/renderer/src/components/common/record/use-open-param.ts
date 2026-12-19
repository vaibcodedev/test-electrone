import { useCallback } from 'react'
import { useUrlParams } from '@/hooks/nav/use-url-params'

/** Selected item id lives in the URL (?open=id) so global search / links can deep-link into any module. */
export function useOpenParam(): [string | null, (id: string | null) => void] {
  const [params, setParams] = useUrlParams()
  const open = params.get('open')
  // The same function for the page's life (useUrlParams): list rows drawn once (VirtualRow is memo) and the header
  // kept between renders keep calling it.
  const setOpen = useCallback(
    (id: string | null) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          if (id) next.set('open', id)
          else next.delete('open')
          return next
        },
        { replace: true }
      )
    },
    [setParams]
  )
  return [open, setOpen]
}
