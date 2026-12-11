import type { ReactElement } from 'react'
import { PHONE_OP_LABEL, phoneOpTitle, type OutboxEntry } from '@shared/domain/phone'
import { entriesText } from '../../model/outbox-text'
import { CopyButton } from '../copy-button'

/** A label and title even for an entry another version of the app made (its operation may be unknown here). */
function nameOf(e: OutboxEntry): { label: string; title: string } {
  const known = Object.hasOwn(PHONE_OP_LABEL, e.op.type)
  const title: unknown = known ? phoneOpTitle(e.op) : null
  return {
    label: known ? PHONE_OP_LABEL[e.op.type] : 'Запис',
    title: typeof title === 'string' ? title : ''
  }
}

/** One kind of entry that never got Vault's answer: what to do about it, the list and its text to copy. */
export function LostGroup({
  id,
  title,
  hint,
  entries
}: {
  id: string
  title: string
  hint: string
  entries: readonly OutboxEntry[]
}): ReactElement | null {
  if (!entries.length) return null
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h3 id={id} className="text-body font-semibold">
        {title}: {entries.length}
      </h3>
      <p className="text-body text-muted-foreground">{hint}</p>
      <ul className="flex flex-col gap-1.5">
        {entries.map((e) => {
          const { label, title } = nameOf(e)
          return (
            <li key={e.id} className="text-body wrap-anywhere">
              <span className="text-muted-foreground">{label}</span>
              {title && ` · ${title}`}
            </li>
          )
        })}
      </ul>
      <CopyButton text={entriesText(entries)} />
    </section>
  )
}
