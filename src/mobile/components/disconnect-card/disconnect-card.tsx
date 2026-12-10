import { useState, type ReactElement } from 'react'
import { Unplug } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

/**
 * «Відключити цей телефон», confirmed in place: an overlay dialog would inject a <style> element, which the CSP
 * refuses.
 */
export function DisconnectCard({ onDisconnect }: { onDisconnect: () => void }): ReactElement {
  const [confirming, setConfirming] = useState(false)
  if (!confirming)
    return (
      <Button variant="soft" size="lg" className="mt-4" onClick={() => setConfirming(true)}>
        <Unplug /> Відключити цей телефон
      </Button>
    )
  return (
    <Card className="mt-4 rounded-2xl py-4">
      <CardContent className="flex flex-col gap-3 px-4">
        <p>Дані з цього телефона буде стерто. Щоб бачити їх знову, відскануйте код із Vault.</p>
        <div className="flex gap-2">
          <Button variant="destructive" size="lg" onClick={onDisconnect}>
            Відключити
          </Button>
          <Button variant="soft" size="lg" onClick={() => setConfirming(false)}>
            Скасувати
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
