import { describe, expect, it } from 'vitest'
import {
  createHoverPlayback,
  type Playable
} from '@/components/common/media/muted-video/hover-playback'

/** A stand-in for the video: counts what the playback asked of it. */
function fakeVideo(): Playable & { plays: number; pauses: number } {
  const v = {
    paused: true,
    plays: 0,
    pauses: 0,
    play(): Promise<void> {
      v.paused = false
      v.plays++
      return Promise.resolve()
    },
    pause(): void {
      v.paused = true
      v.pauses++
    }
  }
  return v
}

describe('createHoverPlayback', () => {
  it('plays under the pointer and pauses when it leaves', () => {
    const v = fakeVideo()
    const p = createHoverPlayback(v)
    p.setHovered(true)
    expect(v.paused).toBe(false)
    p.setHovered(false)
    expect(v.paused).toBe(true)
  })

  it('Tab between the controls of the tile does not restart or pause the video', () => {
    const v = fakeVideo()
    const p = createHoverPlayback(v)
    p.setFocused(true)
    // focusout of the first control, focusin of the next: the blur handler ignores moves inside the tile.
    p.setFocused(true)
    p.setFocused(true)
    expect(v.plays).toBe(1)
    expect(v.pauses).toBe(0)
  })

  it('keeps playing while either the pointer or the focus is on the tile', () => {
    const v = fakeVideo()
    const p = createHoverPlayback(v)
    p.setHovered(true)
    p.setFocused(true)
    p.setHovered(false)
    expect(v.paused).toBe(false)
    p.setFocused(false)
    expect(v.paused).toBe(true)
    expect(v.plays).toBe(1)
  })

  it('never rewinds: a pause leaves the playhead where it is', () => {
    const v = fakeVideo() as Playable & { currentTime?: number }
    v.currentTime = 3
    const p = createHoverPlayback(v)
    p.setHovered(true)
    p.setHovered(false)
    expect(v.currentTime).toBe(3)
  })
})
