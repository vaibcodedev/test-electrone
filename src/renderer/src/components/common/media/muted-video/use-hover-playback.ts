import { useEffect, type RefObject } from 'react'
import { createHoverPlayback } from './hover-playback'

/**
 * Plays the video while its card (the closest `[data-slot="card"]`, else the parent) is pointed at, or focused from
 * the keyboard — the frame around the picture counts as «on it». Off — nothing starts, and a video that was playing
 * is paused (reduced motion switched on).
 */
export function useHoverPlayback(ref: RefObject<HTMLVideoElement | null>, enabled: boolean): void {
  useEffect(() => {
    const video = ref.current
    if (!enabled || !video) return
    const card = video.closest<HTMLElement>('[data-slot="card"]') ?? video.parentElement
    if (!card) return
    const playback = createHoverPlayback(video)
    // A tile already under the pointer (mounted there, or motion was just allowed again) plays without a new move.
    playback.setHovered(card.matches(':hover'))
    const hover = (): void => playback.setHovered(true)
    const unhover = (): void => playback.setHovered(false)
    // :focus-visible — a click that focused a control inside the tile doesn't keep the video going after the pointer left.
    const focus = (e: FocusEvent): void =>
      playback.setFocused(e.target instanceof Element && e.target.matches(':focus-visible'))
    // Focus moving between the tile's own controls isn't leaving: the `focusin` that follows decides.
    const blur = (e: FocusEvent): void => {
      if (!(e.relatedTarget instanceof Node && card.contains(e.relatedTarget)))
        playback.setFocused(false)
    }
    card.addEventListener('pointerenter', hover)
    card.addEventListener('pointerleave', unhover)
    card.addEventListener('focusin', focus)
    card.addEventListener('focusout', blur)
    return () => {
      card.removeEventListener('pointerenter', hover)
      card.removeEventListener('pointerleave', unhover)
      card.removeEventListener('focusin', focus)
      card.removeEventListener('focusout', blur)
      video.pause()
    }
  }, [ref, enabled])
}
