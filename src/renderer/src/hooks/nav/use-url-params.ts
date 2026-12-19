import { useCallback, useLayoutEffect, useRef } from 'react'
import { useSearchParams, type SetURLSearchParams } from 'react-router'

/**
 * `useSearchParams` with a setter that stays the same for the component's life. The router's setter is a new
 * function on every change of the search (it reads the params of its render): a header or list row kept between
 * renders (memo, useMemo) and holding it would call a stale one, or draw again on each `?open=`. This one calls the
 * router's latest.
 */
export function useUrlParams(): [URLSearchParams, SetURLSearchParams] {
  const [params, setParams] = useSearchParams()
  const latest = useRef(setParams)
  useLayoutEffect(() => {
    latest.current = setParams
  }, [setParams])
  const set = useCallback<SetURLSearchParams>((next, options) => latest.current(next, options), [])
  return [params, set]
}
