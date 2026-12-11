/**
 * The on-screen keyboard's height as `--keyboard` on the page (0px without it): iOS lays the keyboard over the page
 * instead of making the page shorter, so a bar fixed to the bottom would sit under it. Read from the visual viewport —
 * the part of the page still visible — and written through the CSSOM (the CSP allows no inline style attribute).
 */
import { useEffect } from 'react'

export function useKeyboardInset(): void {
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const root = document.documentElement
    const update = (): void => {
      const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
      root.style.setProperty('--keyboard', `${Math.round(inset)}px`)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      root.style.removeProperty('--keyboard')
    }
  }, [])
}
