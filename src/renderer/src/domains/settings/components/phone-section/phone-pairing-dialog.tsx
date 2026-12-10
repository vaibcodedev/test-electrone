import { useMemo, useState, type ReactElement } from 'react'
import { Copy, QrCode } from 'lucide-react'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { qrPath } from '../../model/phone'

/** The code as a QR: dark on light in both themes (a scanner reads it best that way). */
function PairingQr({ code }: { code: string }): ReactElement {
  const { size, d } = useMemo(() => qrPath(code), [code])
  return (
    <svg
      role="img"
      aria-label="QR-код для телефона"
      viewBox={`-4 -4 ${size + 8} ${size + 8}`}
      shapeRendering="crispEdges"
      className="mx-auto size-64 rounded-xl bg-white fill-black"
    >
      <path d={d} />
    </svg>
  )
}

/**
 * «Показати код для телефона»: the pairing code (address, read token, data key) fetched from main only now, shown as
 * a QR for the phone app's scanner and as text. Forgotten when the dialog has closed.
 */
export function PhonePairingDialog(): ReactElement {
  const [code, setCode] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  // Copied by main through the secret clipboard: cleared after a minute if it is still there.
  const copy = useApiMutation('phone', 'copyPairing', {
    successMessage: 'Код скопійовано — буфер очиститься за хвилину'
  })
  const pairing = useApiMutation('phone', 'pairing', {
    onSuccess: (p) => {
      setCode(p.code)
      setOpen(true)
    }
  })
  return (
    <>
      <Button
        size="sm"
        variant="subtle"
        disabled={pairing.isPending}
        onClick={() => pairing.mutate(undefined)}
      >
        <QrCode data-icon="inline-start" /> Показати код
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="flex flex-col overflow-hidden rounded-3xl p-6 sm:max-w-110"
          onCloseAutoFocus={() => setCode(null)}
        >
          <DialogHeader>
            <DialogTitle className="font-display text-heading">Код для телефона</DialogTitle>
            <DialogDescription>
              Відкрийте застосунок Vault на телефоні й відскануйте код або вставте його текстом. Хто
              має цей код, бачить ваші дані — не пересилайте його й не показуйте стороннім.
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-3">
            {code && <PairingQr code={code} />}
          </DialogBody>
          <DialogFooter className="gap-2">
            <Button
              variant="soft"
              disabled={!code || copy.isPending}
              onClick={() => copy.mutate(undefined)}
            >
              <Copy data-icon="inline-start" /> Скопіювати текстом
            </Button>
            <Button variant="lime" onClick={() => setOpen(false)}>
              Готово
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
