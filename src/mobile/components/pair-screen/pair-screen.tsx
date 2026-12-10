import { useState, type ReactElement } from 'react'
import { ScanQrCode, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { QrScanner } from '../qr-scanner'

/** Safari and an installed app keep separate data on iOS: the pairing has to happen inside the installed one. */
const inSafariOnIos = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) &&
  !(navigator as Navigator & { standalone?: boolean }).standalone

/** Pairing: scan the code Vault shows, or paste it as text. */
export function PairScreen({
  notice,
  onPair
}: {
  notice: string | null
  /** The error text, or null when paired. */
  onPair: (code: string) => Promise<string | null>
}): ReactElement {
  const [scanning, setScanning] = useState(false)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const pair = async (value: string): Promise<void> => {
    setScanning(false)
    setBusy(true)
    setError(await onPair(value))
    setBusy(false)
  }

  return (
    <>
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-title">Vault</h1>
        <p className="text-muted-foreground">
          Перегляд вашого Vault на телефоні. На комп’ютері відкрийте Налаштування › Телефон ›
          «Підключити телефон».
        </p>
      </header>
      {notice && (
        <p role="status" className="text-warn">
          {notice}
        </p>
      )}
      {inSafariOnIos() && (
        <Card className="rounded-2xl py-4">
          <CardContent className="px-4">
            Спершу додайте застосунок на екран «Додому»: «Поділитися», далі «На екран “Додому”».
            Відкрийте його звідти й підключайте вже там: Safari зберігає дані окремо.
          </CardContent>
        </Card>
      )}
      {scanning ? (
        <>
          <QrScanner onCode={(value) => void pair(value)} />
          <Button variant="soft" size="lg" onClick={() => setScanning(false)}>
            <X /> Закрити камеру
          </Button>
        </>
      ) : (
        <Button variant="lime" size="lg" disabled={busy} onClick={() => setScanning(true)}>
          <ScanQrCode /> Сканувати QR-код
        </Button>
      )}
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel htmlFor="pairing-code">Або вставте код текстом</FieldLabel>
        <Textarea
          id="pairing-code"
          value={code}
          placeholder="VAULT-PHONE-1.…"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={error ? true : undefined}
          onChange={(e) => setCode(e.target.value)}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <Button size="lg" disabled={busy || !code.trim()} onClick={() => void pair(code)}>
        {busy ? 'Перевіряю…' : 'Підключити'}
      </Button>
    </>
  )
}
