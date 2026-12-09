/** The part of an HTMLVideoElement the playback needs (so the rule can be tested without a DOM). */
export interface Playable {
  readonly paused: boolean
  play(): Promise<void>
  pause(): void
}

export interface HoverPlayback {
  setHovered(on: boolean): void
  setFocused(on: boolean): void
}

/**
 * When a tile's video plays: while the pointer is on the tile or keyboard focus is anywhere inside it. The video
 * is started and paused only when that really changes — Tab from one control of the tile to the next fires
 * `focusout` + `focusin`, which must not interrupt the picture — and it stops where it is: the old jump back to
 * the start made the frame leap the moment the pointer left.
 */
export function createHoverPlayback(media: Playable): HoverPlayback {
  let hovered = false
  let focused = false
  const sync = (): void => {
    const wanted = hovered || focused
    if (wanted && media.paused) void media.play().catch(() => undefined)
    else if (!wanted && !media.paused) media.pause()
  }
  return {
    setHovered(on): void {
      hovered = on
      sync()
    },
    setFocused(on): void {
      focused = on
      sync()
    }
  }
}
