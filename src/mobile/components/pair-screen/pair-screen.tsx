import { lazy, Suspense, useState, type ReactElement } from 'react'
import { ScanQrCode, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { BrandMark } from '@/components/common/brand-mark'
import type { OutboxEntry } from '@shared/domain/phone'
import { LostEntries } from '../lost-entries'
import { PaperPanel } from '../paper-panel'

const NONE: OutboxEntry[] = []

/** The QR reader (a large library) loads only when the camera is opened: a paired phone never needs it. */
const QrScanner = lazy(() => import('../qr-scanner').then((m) => ({ default: m.QrScanner })))

/** Safari and an installed app keep separate data on iOS: the pairing has to happen inside the installed one. */
const inSafariOnIos = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) &&
  !(navigator as Navigator & { standalone?: boolean }).standalone

/** Pairing: scan the code Vault shows, or paste it as text. */
export function PairScreen({
  notice,
  lost = NONE,
  onForgetLost,
  onPair
}: {
  notice: string | null
  /** Added here, never applied when the phone was disconnected: shown to be copied. */
  lost?: OutboxEntry[]
  onForgetLost?: () => void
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
      <div className="safe-top" />
      <PaperPanel>
        <header className="flex flex-col gap-3">
          <span className="flex size-12 items-center justify-center rounded-full bg-ink text-ink-accent">
            <BrandMark className="size-6" />
          </span>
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
        {onForgetLost && <LostEntries entries={lost} onForget={onForgetLost} />}
        {inSafariOnIos() && (
          <Card className="py-4">
            <CardContent className="px-5">
              Спершу додайте застосунок на екран «Додому»: «Поділитися», далі «На екран “Додому”».
              Відкрийте його звідти й підключайте вже там: Safari зберігає дані окремо.
            </CardContent>
          </Card>
        )}
        {scanning ? (
          <>
            <Suspense fallback={<Spinner className="mx-auto size-6" />}>
              <QrScanner onCode={(value) => void pair(value)} />
            </Suspense>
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
      </PaperPanel>
    </>
  )
}
