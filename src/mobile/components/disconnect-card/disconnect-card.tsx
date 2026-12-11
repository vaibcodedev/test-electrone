import { useState, type ReactElement } from 'react'
import { Unplug } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * «Відключити цей телефон», confirmed in place: an overlay dialog would inject a <style> element, which the CSP
 * refuses. A quiet action at the end of the home screen; the dangerous button appears only in the confirmation.
 */
export function DisconnectCard({
  onDisconnect,
  waiting = 0
}: {
  onDisconnect: () => void
  /** Added here and not in Vault yet: after disconnecting they can only be copied. */
  waiting?: number
}): ReactElement {
  const [confirming, setConfirming] = useState(false)
  if (!confirming)
    return (
      <Button variant="soft" size="lg" className="self-start" onClick={() => setConfirming(true)}>
        <Unplug /> Відключити цей телефон
      </Button>
    )
  return (
    <section
      role="group"
      aria-label="Відключити цей телефон"
      className="flex flex-col gap-3 rounded-3xl bg-surface p-4"
    >
      <p className="text-body">
        Дані з цього телефона буде стерто. Щоб бачити їх знову, відскануйте код із Vault.
      </p>
      {waiting > 0 && (
        <p className="text-body text-warn">
          Ще не дійшли до Vault: {waiting}. Після відключення їх можна буде лише скопіювати.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" size="lg" onClick={onDisconnect}>
          <Unplug /> Відключити
        </Button>
        <Button variant="soft" size="lg" onClick={() => setConfirming(false)}>
          Скасувати
        </Button>
      </div>
    </section>
  )
}
