import { useState, type ReactElement } from 'react'
import { TriangleAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { OutboxEntry } from '@shared/domain/phone'
import { LostGroup } from '../lost-group'

/**
 * What was added on this phone and never got Vault's answer: after the phone was disconnected (on the pairing screen),
 * or kept by another version of the app that this one can't send (`paired`). Sent ones are told apart — they reached the
 * storage, but whether Vault took them is unknown, and adding one that is there would make a second record. Kept, with
 * their text to copy, until the person lets them go (or pairs again). Nothing is dropped unseen.
 */
export function LostEntries({
  entries,
  paired = false,
  onForget
}: {
  entries: OutboxEntry[]
  paired?: boolean
  onForget: () => void
}): ReactElement | null {
  const [confirming, setConfirming] = useState(false)
  if (!entries.length) return null
  const sent = entries.filter((e) => e.state === 'sent')
  const unsent = entries.filter((e) => e.state !== 'sent')
  return (
    <section
      aria-labelledby="lost-title"
      className="flex flex-col gap-3 rounded-3xl bg-warn/12 p-4"
    >
      <h2 id="lost-title" className="flex items-center gap-2 text-body font-semibold text-warn">
        <TriangleAlert aria-hidden className="size-4 shrink-0" />
        {paired ? 'Цей застосунок їх не надішле' : 'Vault не підтвердив'}: {entries.length}
      </h2>
      <p className="text-body">
        {paired
          ? 'Ці записи зберегла інша версія застосунку, і ця вже не може їх надіслати. Скопіюйте їх і додайте на комп’ютері.'
          : 'Телефон від’єднали, поки ці записи чекали на відповідь Vault. Тут їх можна скопіювати.'}{' '}
        Після «Прибрати» або нового підключення їх не буде.
      </p>
      <LostGroup
        id="lost-unsent"
        title="Могли не дійти до Vault"
        hint="Перевірте їх на комп’ютері й за потреби додайте."
        entries={unsent}
      />
      <LostGroup
        id="lost-sent"
        title="Невідомо, чи дійшли до Vault"
        hint="Телефон устиг їх надіслати, але Vault не відповів, чи додав їх. Знайдіть кожен на комп’ютері: якщо його немає — додайте, якщо є — не додавайте вдруге."
        entries={sent}
      />
      {confirming ? (
        <Button variant="destructive" size="lg" className="self-start" onClick={onForget}>
          <X /> Так, прибрати
        </Button>
      ) : (
        <Button variant="soft" size="lg" className="self-start" onClick={() => setConfirming(true)}>
          <X /> Прибрати
        </Button>
      )}
    </section>
  )
}
