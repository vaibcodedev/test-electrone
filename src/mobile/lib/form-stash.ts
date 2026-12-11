import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import type { Draft } from '../model/forms'

/**
 * The form being filled survives «Перезапустити» (app-update.ts): its draft goes to sessionStorage just before the
 * reload and the same form takes it back once, by its key (the operation and the record it is for). The outbox and the
 * pairing live in IndexedDB and need nothing.
 */
const KEY = 'vault-form-stash'

let live: { key: string; draft: Draft } | null = null

function takeStash(key: string): Draft | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const stash = JSON.parse(raw) as { key?: unknown; draft?: unknown }
    if (stash.key !== key || !stash.draft || typeof stash.draft !== 'object') return null
    sessionStorage.removeItem(KEY)
    return stash.draft as Draft
  } catch {
    return null
  }
}

/** useState for a form's draft that a restart for an update does not lose. */
export function useStashedDraft(
  key: string,
  initial: () => Draft
): [Draft, Dispatch<SetStateAction<Draft>>] {
  const [draft, setDraft] = useState<Draft>(() => takeStash(key) ?? initial())
  useEffect(() => {
    live = { key, draft }
    return () => {
      if (live?.key === key) live = null
    }
  }, [key, draft])
  return [draft, setDraft]
}

/** Right before the reload: the open form's draft, if there is one. */
export function stashForRestart(): void {
  try {
    if (live) sessionStorage.setItem(KEY, JSON.stringify(live))
  } catch {
    /* private mode without storage: the form starts empty, nothing else is lost */
  }
}
