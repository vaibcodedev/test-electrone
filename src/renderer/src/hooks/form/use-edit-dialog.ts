import { useCallback, useState } from 'react'

/**
 * State of an «add / edit» dialog. `key` changes on every opening, so a form closed with «Скасувати»
 * never shows its unsaved values again — pass it as the dialog's React key.  is stable: a memoised list
 * handed it doesn't re-render when the dialog opens or closes.
 */
export function useEditDialog<T>(): {
  editing: T | null
  open: boolean
  key: number
  openWith: (item: T | null) => void
  setOpen: (open: boolean) => void
} {
  const [editing, setEditing] = useState<T | null>(null)
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState(0)
  const openWith = useCallback((item: T | null): void => {
    setEditing(item)
    setKey((n) => n + 1)
    setOpen(true)
  }, [])
  return { editing, open, key, openWith, setOpen }
}
