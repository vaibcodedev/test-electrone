/** The edges of the skeleton timing: a load that ends at 0 / 149 / 150 / 499 / 500 ms, the route delay, the handoff. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Timing = typeof import('../../src/renderer/src/lib/motion/skeleton-timing')
let t: Timing

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  vi.resetModules()
  t = await import('../../src/renderer/src/lib/motion/skeleton-timing')
})
afterEach(() => vi.useRealTimers())

/** A load of `ms` behind a gate with a skeleton of `delay`: whether the skeleton is still on screen when data arrives. */
function skeletonAtArrival(ms: number, delay = t.SKELETON_DELAY): boolean {
  let held = false
  const show = (loading: boolean): boolean =>
    (held = t.gateShowsSkeleton(loading, held, t.skeletonYoung()))
  show(true)
  if (t.initialReveal(delay) !== 'hidden') t.markSkeletonShown()
  else setTimeout(() => t.markSkeletonShown(), delay)
  vi.advanceTimersByTime(ms)
  return show(false)
}

describe('a load of N ms', () => {
  it.each([
    [0, false],
    [1, false],
    [149, false],
    [150, true],
    [151, true],
    [499, true],
    [500, false],
    [2000, false]
  ])('ends at %i ms: skeleton on screen at that moment — %s', (ms, expected) => {
    expect(skeletonAtArrival(ms)).toBe(expected)
  })
})

describe('the constants stay sane', () => {
  it('a route waits longer than a block, the minimum is not shorter than the delay', () => {
    expect(t.ROUTE_SKELETON_DELAY).toBeGreaterThan(t.SKELETON_DELAY)
    expect(t.SKELETON_MIN_SHOW).toBeGreaterThanOrEqual(t.SKELETON_DELAY)
    expect(t.SKELETON_HANDOFF).toBeLessThan(t.SKELETON_DELAY)
  })
})

describe('the handoff window', () => {
  it('a skeleton gone 99 ms ago is still the same run, 100 ms ago a new one', () => {
    const done = t.markSkeletonShown()
    done()
    vi.advanceTimersByTime(t.SKELETON_HANDOFF - 1)
    expect(t.skeletonOnScreen()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(t.skeletonOnScreen()).toBe(false)
  })

  it('a leave called twice counts once', () => {
    const a = t.markSkeletonShown()
    const b = t.markSkeletonShown()
    a()
    a()
    expect(t.skeletonOnScreen()).toBe(true)
    b()
    vi.advanceTimersByTime(t.SKELETON_HANDOFF)
    expect(t.skeletonOnScreen()).toBe(false)
  })

  it('the route delay hides a chunk that arrives under 350 ms', () => {
    expect(skeletonAtArrival(349, t.ROUTE_SKELETON_DELAY)).toBe(false)
  })
})
