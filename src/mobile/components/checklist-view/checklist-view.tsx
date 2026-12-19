import { useId, type ReactElement } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { useAdd } from '../../lib/add-context'
import type { CheckItem, TickTarget } from '../../model/types'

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
const mark = (done: boolean): ReactElement => (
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

/** An item's text and hint; while ticking it is the checkbox's label (a tap on the text ticks too). */
const itemText = (item: CheckItem): ReactElement => (
  <>
    <span
      className={cn('selectable text-lead wrap-anywhere', item.done && 'text-muted-foreground')}
    >
      <span className="sr-only">{item.done ? 'Виконано: ' : 'Не виконано: '}</span>
      {item.text}
    </span>
    {item.hint && (
      <span className="text-caption whitespace-pre-wrap text-muted-foreground wrap-anywhere">
        {item.hint}
      </span>
    )}
  </>
)

/**
 * A checklist as Vault shows a run: section headings with «X з Y», a round mark per item; a done item is muted, never
 * struck through (docs/design-system.md §7). A run (or a card's sub-tasks) Vault takes ticks for (`tick`) is ticked
 * here like on the computer: the round checkbox, the whole row is its label (a 44px row).
 */
export function ChecklistView({
  items,
  tick: target
}: {
  items: CheckItem[]
  tick?: TickTarget
}): ReactElement {
  const add = useAdd()
  const base = useId()
  // A card's sub-tasks are ticked while Дошки take changes, a run's items — while Чек-листи do.
  const tick = target && add?.can('card' in target ? 'boards' : 'checklists') ? add.tick : null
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
            {part.items.map((item, k) => {
              const id = `${base}-${i}-${k}`
              const itemId = item.id
              return tick && target && itemId ? (
                <li key={k} className="-my-1.5 flex min-h-11 items-start gap-3 py-1.5">
                  <Checkbox
                    id={id}
                    variant="round"
                    checked={item.done}
                    onCheckedChange={(v) => tick(target, itemId, v === true)}
                    aria-label={item.text}
                    className="mt-0.5"
                  />
                  <Label
                    htmlFor={id}
                    className="flex min-w-0 flex-col items-start gap-0.5 leading-normal font-normal text-foreground"
                  >
                    {itemText(item)}
                  </Label>
                </li>
              ) : (
                <li key={k} className="flex items-start gap-3">
                  {mark(item.done)}
                  <div className="flex min-w-0 flex-col gap-0.5">{itemText(item)}</div>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
