import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Timing = typeof import('../../src/renderer/src/lib/motion/skeleton-timing')

let t: Timing

/** A skeleton as useSkeletonReveal drives it: unseen until its delay, then counted in the run until it leaves. */
function mount(
  delay = t.SKELETON_DELAY,
  reduced = false
): {
  state: () => string
  leave: () => void
} {
  let state = t.initialReveal(delay)
  let done: (() => void) | undefined = state === 'hidden' ? undefined : t.markSkeletonShown()
  const timer =
    state === 'hidden'
      ? setTimeout(() => {
          state = t.revealAfterDelay(reduced)
          done = t.markSkeletonShown()
        }, delay)
      : undefined
  return {
    state: () => state,
    leave: () => {
      clearTimeout(timer)
      done?.()
    }
  }
}

/** A gate (useDelayedSkeleton) over a load of `ms`: whether it shows the skeleton at each moment asked. */
function gate(): { show: (loading: boolean) => boolean } {
  let held = false
  return {
    show: (loading) => (held = t.gateShowsSkeleton(loading, held, t.skeletonYoung()))
  }
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  vi.resetModules()
  t = await import('../../src/renderer/src/lib/motion/skeleton-timing')
})

afterEach(() => {
  vi.useRealTimers()
})

describe('skeleton timing', () => {
  it('a quick load never paints the skeleton', () => {
    const g = gate()
    expect(g.show(true)).toBe(true)
    const s = mount()
    vi.advanceTimersByTime(100)
    // The data came at 100 ms: content at once, the skeleton was never seen.
    expect(g.show(false)).toBe(false)
    expect(s.state()).toBe('hidden')
    s.leave()
    vi.advanceTimersByTime(500)
    expect(s.state()).toBe('hidden')
  })

  it('a slow load shows it after the delay with a fade and holds it the minimum', () => {
    const g = gate()
    g.show(true)
    const s = mount()
    vi.advanceTimersByTime(t.SKELETON_DELAY - 1)
    expect(s.state()).toBe('hidden')
    vi.advanceTimersByTime(1)
    expect(s.state()).toBe('fading')
    // The data came 100 ms after the skeleton showed: it stays until the minimum has passed.
    vi.advanceTimersByTime(100)
    expect(g.show(false)).toBe(true)
    vi.advanceTimersByTime(t.SKELETON_MIN_SHOW - 101)
    expect(g.show(false)).toBe(true)
    vi.advanceTimersByTime(1)
    expect(g.show(false)).toBe(false)
  })

  it('a skeleton seen longer than the minimum gives way at once', () => {
    const g = gate()
    g.show(true)
    mount()
    vi.advanceTimersByTime(1500)
    expect(g.show(false)).toBe(false)
  })

  it('content once shown does not turn back into a skeleton for another young one', () => {
    const g = gate()
    expect(g.show(false)).toBe(false)
    mount(0)
    expect(t.skeletonYoung()).toBe(true)
    expect(g.show(false)).toBe(false)
  })

  it('the next skeleton takes over at once and the minimum counts from the first', () => {
    const route = mount()
    vi.advanceTimersByTime(t.SKELETON_DELAY + 50)
    route.leave()
    // The page's own skeleton mounts in the same commit (or a moment later): no wait, no fade.
    vi.advanceTimersByTime(t.SKELETON_HANDOFF - 1)
    const page = mount()
    expect(page.state()).toBe('shown')
    const g = gate()
    g.show(true)
    // 50 ms of the route's skeleton, the handoff gap, the rest of the minimum on the page's one.
    vi.advanceTimersByTime(t.SKELETON_MIN_SHOW - 50 - (t.SKELETON_HANDOFF - 1) - 1)
    expect(g.show(false)).toBe(true)
    vi.advanceTimersByTime(1)
    expect(g.show(false)).toBe(false)
  })

  it('a new run starts after a pause and waits its delay again', () => {
    const a = mount(0)
    a.leave()
    vi.advanceTimersByTime(t.SKELETON_HANDOFF)
    expect(mount().state()).toBe('hidden')
  })

  it('with reduced motion the skeleton shows without the fade', () => {
    const s = mount(t.SKELETON_DELAY, true)
    vi.advanceTimersByTime(t.SKELETON_DELAY)
    expect(s.state()).toBe('shown')
  })

  it('a route chunk waits for a seen skeleton to stay its minimum', async () => {
    mount(0)
    let settled = false
    void t.skeletonsSettled().then(() => (settled = true))
    await vi.advanceTimersByTimeAsync(t.SKELETON_MIN_SHOW - 1)
    expect(settled).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(settled).toBe(true)
  })

  it('a route chunk does not wait when no skeleton was seen', async () => {
    let settled = false
    void t.skeletonsSettled().then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(true)
  })
})
