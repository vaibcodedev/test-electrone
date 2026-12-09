import { useId, type ReactElement } from 'react'
import { Checkbox } from '@/components/ui/checkbox'

/** Checklist rows as on the «Чек-листи» page: a box per step (not tickable here), the hint under it. */
export function CheckRows({
  items
}: {
  items: (string | { text: string; hint?: string })[]
}): ReactElement {
  const base = useId()
  return (
    <ul className="flex flex-col gap-1">
      {items.map((raw, i) => {
        const it = typeof raw === 'string' ? { text: raw, hint: '' } : raw
        const id = `${base}-${i}`
        return (
          <li key={id} className="flex items-start gap-3 rounded-xl px-1 py-1.5">
            <Checkbox
              id={id}
              disabled
              className="mt-0.5"
              aria-describedby={it.hint ? `${id}-hint` : undefined}
            />
            <label htmlFor={id} className="min-w-0">
              <span className="text-lead leading-snug wrap-anywhere">{it.text}</span>
              {it.hint && (
                <span id={`${id}-hint`} className="mt-0.5 block text-caption text-muted-foreground">
                  {it.hint}
                </span>
              )}
            </label>
          </li>
        )
      })}
    </ul>
  )
}
