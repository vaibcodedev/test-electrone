/** One send at a time for a create / save form (useFormGate): a double Enter made duplicate plans and expenses. */
import { describe, expect, it } from 'vitest'
import { SubmitLock } from '@/lib/form/submit-lock'

describe('SubmitLock', () => {
  it('takes no second send while the first is running', () => {
    const lock = new SubmitLock()
    expect(lock.take()).not.toBeNull()
    expect(lock.take()).toBeNull()
    expect(lock.busy).toBe(true)
  })

  it('a failed send (its promise rejected) takes the next try', () => {
    const lock = new SubmitLock()
    const token = lock.take()!
    lock.release(token)
    expect(lock.busy).toBe(false)
    expect(lock.take()).not.toBeNull()
  })

  it('a mutate without a promise is over when pending goes up and down — not before', () => {
    const lock = new SubmitLock()
    const token = lock.take()!
    lock.pending(false)
    expect(lock.busy).toBe(true)
    lock.pending(true)
    // The wait for a send that raised nothing does not free a running request.
    lock.idle(token)
    expect(lock.busy).toBe(true)
    lock.pending(false)
    expect(lock.busy).toBe(false)
  })

  it('a send that raised no pending is free after the wait', () => {
    const lock = new SubmitLock()
    const token = lock.take()!
    lock.idle(token)
    expect(lock.busy).toBe(false)
  })

  it('a send of an earlier opening does not free the new one', () => {
    const lock = new SubmitLock()
    const old = lock.take()!
    lock.reset()
    const fresh = lock.take()!
    lock.release(old)
    lock.idle(old)
    expect(lock.busy).toBe(true)
    lock.release(fresh)
    expect(lock.busy).toBe(false)
  })
})
