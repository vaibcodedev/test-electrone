import { useCallback, useLayoutEffect, useRef } from 'react'
import { useSearchParams } from 'react-router'

/** Selected item id lives in the URL (?open=id) so global search / links can deep-link into any module. */
export function useOpenParam(): [string | null, (id: string | null) => void] {
  const [params, setParams] = useSearchParams()
  const open = params.get('open')
  // The router's setter is a new function on every change of the search (it reads the params of its render): the one
  // given out stays the same for the page's life — list rows drawn once (VirtualRow is memo) keep calling it — and
  // calls the router's latest.
  const latest = useRef(setParams)
  useLayoutEffect(() => {
    latest.current = setParams
  }, [setParams])
  const setOpen = useCallback((id: string | null) => {
    latest.current(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (id) next.set('open', id)
        else next.delete('open')
        return next
      },
      { replace: true }
    )
  }, [])
  return [open, setOpen]
}
