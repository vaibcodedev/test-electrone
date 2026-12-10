import type { ReactElement } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { CheckItem } from '../../model/types'

interface Part {
  title: string
  items: CheckItem[]
}

/** Items under their sections, in order; items before the first section form a part without a title. */
function parts(items: CheckItem[]): Part[] {
  const out: Part[] = []
  for (const item of items) {
    const last = out.at(-1)
    if (last && last.title === item.section) last.items.push(item)
    else out.push({ title: item.section, items: [item] })
  }
  return out
}

/** The mark of an item: a lime circle with a tick when done, an empty ring when not. Not a control: nothing to tick here. */
const tick = (done: boolean): ReactElement => (
  <span
    aria-hidden
    className={cn(
      'mt-px flex size-6 shrink-0 items-center justify-center rounded-full',
      done ? 'bg-lime text-lime-foreground' : 'border-[1.5px] border-foreground/35'
    )}
  >
    {done && <Check className="size-4" strokeWidth={3} />}
  </span>
)

/**
 * A checklist while reading, as Vault shows a run: section headings with «X з Y», a round mark per item; a done item
 * is muted, never struck through (docs/design-system.md §7).
 */
export function ChecklistView({ items }: { items: CheckItem[] }): ReactElement {
  return (
    <div className="flex flex-col gap-6">
      {parts(items).map((part, i) => (
        <section key={`${part.title}-${i}`} className="flex flex-col gap-3">
          {part.title && (
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="min-w-0 font-display text-heading wrap-anywhere">{part.title}</h2>
              <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
                {part.items.filter((x) => x.done).length} з {part.items.length}
              </span>
            </div>
          )}
          <ul className="flex flex-col gap-3.5">
            {part.items.map((item, k) => (
              <li key={k} className="flex items-start gap-3">
                {tick(item.done)}
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span
                    className={cn(
                      'selectable text-lead wrap-anywhere',
                      item.done && 'text-muted-foreground'
                    )}
                  >
                    <span className="sr-only">{item.done ? 'Виконано: ' : 'Не виконано: '}</span>
                    {item.text}
                  </span>
                  {item.hint && (
                    <span className="text-caption whitespace-pre-wrap text-muted-foreground">
                      {item.hint}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
