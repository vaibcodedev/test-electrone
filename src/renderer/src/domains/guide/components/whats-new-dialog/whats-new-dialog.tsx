import { useMemo, type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { notesSince } from '@shared/domain/whats-new'
import { useApi, useApiMutation } from '@/api/query'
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
import { useUi } from '@/stores/ui-store'
import { AfterUpdateSteps } from '../after-update-steps'
import { ReleaseNotes } from '../release-notes'

/**
 * «Що нового»: once by itself after an update (useWhatsNewAutoOpen), then from the sidebar plate, the guide or the
 * settings. The steps after the update first (only for features the person uses), then the notes of every release
 * since the version seen last. Closing it in any way marks the version seen; it never blocks the app.
 */
export function WhatsNewDialog(): ReactElement {
  const open = useUi((s) => s.whatsNewOpen)
  const setOpen = useUi((s) => s.setWhatsNewOpen)
  const navigate = useNavigate()
  const { data } = useApi('whatsNew', 'state')
  const dismiss = useApiMutation('whatsNew', 'dismiss')
  const releases = useMemo(() => notesSince(data?.from ?? null), [data?.from])
  const actions = data?.actions ?? []

  const close = (): void => {
    setOpen(false)
    if (data?.open) dismiss.mutate(undefined)
  }
  const go = (route: string): void => {
    close()
    navigate(route)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())}>
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-xl" data-whats-new="">
        <DialogHeader>
          <DialogTitle>Що нового у Vault</DialogTitle>
          <DialogDescription>
            {data?.version ? `Версія ${data.version}.` : ''}{' '}
            {actions.length > 0
              ? 'Що Vault зробив після оновлення і що лишилося, — нижче; галочки він ставить сам.'
              : 'Коротко про зміни.'}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-6">
          {actions.length > 0 && (
            <section className="flex flex-col gap-3" aria-label="Після оновлення">
              <h3 className="text-caption font-medium text-muted-foreground">Після оновлення</h3>
              <AfterUpdateSteps actions={actions} onGo={go} />
            </section>
          )}
          <ReleaseNotes releases={releases} />
        </DialogBody>
        <DialogFooter>
          <Button variant="lime" onClick={close}>
            Зрозуміло
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
