import { useState } from 'react'

/**
 * A stored file that does not load (deleted from the data folder by hand, a broken copy): `missing` is true for
 * this `src` until the source changes, `onError` is for the `<img>` / `<video>`. One mechanism for every place that
 * shows a stored file — the caller renders `MissingFile` (or its own quiet placeholder) instead of the broken icon.
 */
export function useMissingFile(src: string | undefined): { missing: boolean; onError: () => void } {
  const [failed, setFailed] = useState<string | null>(null)
  return { missing: !!src && failed === src, onError: () => setFailed(src ?? null) }
}
