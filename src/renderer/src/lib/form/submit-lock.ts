/**
 * One send at a time for a create / save form. A second Enter or click lands before the page re-renders with
 * `pending` (a heavy page froze for a second, input events ran ahead of TanStack's notify timer) — and created a
 * duplicate plan or expense. The lock is taken on send and let go only when that send is over:
 * - the promise it returned settled (an error keeps the form open — it must take the next try);
 * - `pending` went up and came down again (a `mutate` that returned nothing);
 * - a send that returned nothing and raised no `pending` — after `IDLE_MS` (nothing to wait for).
 * A closed form sends nothing (useFormGate) and a new opening starts unlocked.
 */
export const IDLE_MS = 600

type State = 'free' | 'sent' | 'pending'

export class SubmitLock {
  private state: State = 'free'
  private session = 0

  /** Whether a send is still running. */
  get busy(): boolean {
    return this.state !== 'free'
  }

  /**
   * Takes the lock for a send: false — one is already running, send nothing. The returned token lets go of this
   * send only (an old send settling after a new opening must not free the new one).
   */
  take(): number | null {
    if (this.state !== 'free') return null
    this.state = 'sent'
    return ++this.session
  }

  /** The send `token` is over (its promise settled, or nothing was awaited and the wait ran out). */
  release(token: number): void {
    if (token === this.session) this.state = 'free'
  }

  /** The request flag of the form: up — the send is seen running, down after up — it is over. */
  pending(pending: boolean): void {
    if (pending && this.state === 'sent') this.state = 'pending'
    else if (!pending && this.state === 'pending') this.state = 'free'
  }

  /** A send that returned nothing: free after the wait only if `pending` never came up meanwhile. */
  idle(token: number): void {
    if (token === this.session && this.state === 'sent') this.state = 'free'
  }

  /** A new opening of the form: whatever ran before is not this session's. */
  reset(): void {
    this.state = 'free'
    this.session++
  }
}
