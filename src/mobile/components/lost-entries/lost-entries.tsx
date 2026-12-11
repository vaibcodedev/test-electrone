import { useState, type ReactElement } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PHONE_OP_LABEL, phoneOpTitle, type OutboxEntry } from '@shared/domain/phone'
import { entriesText } from '../../model/outbox-text'
import { CopyButton } from '../copy-button'

/**
 * What was added on this phone and never reached Vault when the phone was disconnected: kept on the pairing screen,
 * with its text to copy, until the person lets it go (or pairs again). Nothing is dropped unseen.
 */
export function LostEntries({
  entries,
  onForget
}: {
  entries: OutboxEntry[]
  onForget: () => void
}): ReactElement | null {
  const [confirming, setConfirming] = useState(false)
  if (!entries.length) return null
  return (
    <section
      aria-labelledby="lost-title"
      className="flex flex-col gap-3 rounded-3xl bg-warn/12 p-4"
    >
      <h2 id="lost-title" className="flex items-center gap-2 text-body font-semibold text-warn">
        <TriangleAlert aria-hidden className="size-4 shrink-0" />
        Могли не дійти до Vault: {entries.length}
      </h2>
      <p className="text-body">
        Телефон від’єднали, поки ці записи чекали на Vault. Перевірте їх на комп’ютері й за потреби
        додайте — тут їх можна скопіювати. Після «Прибрати» або нового підключення їх не буде.
      </p>
      <ul className="flex flex-col gap-1.5">
        {entries.map((e) => {
          const title = phoneOpTitle(e.op)
          return (
            <li key={e.id} className="text-body wrap-anywhere">
              <span className="text-muted-foreground">{PHONE_OP_LABEL[e.op.type]}</span>
              {title && ` · ${title}`}
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2 *:grow">
        <CopyButton text={entriesText(entries)} />
        {confirming ? (
          <Button variant="destructive" size="lg" onClick={onForget}>
            <X /> Так, прибрати
          </Button>
        ) : (
          <Button variant="soft" size="lg" onClick={() => setConfirming(true)}>
            <X /> Прибрати
          </Button>
        )}
      </div>
    </section>
  )
}
