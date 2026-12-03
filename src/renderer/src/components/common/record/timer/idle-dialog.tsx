import type { ReactElement } from 'react'
import { useApi, useApiMutation } from '@/api/query'
import { fmtMinutes } from '@/lib/format/format'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'

/**
 * «Вас не було N хв»: the person was away (no input, locked, asleep) or Vault was closed while the timer ran.
 * «Залишити» keeps the time (Esc too — nothing is lost by not deciding); «Відкинути N хв» cuts exactly that stretch
 * out of the record. The question lives in main (`running().pendingIdle`): every window shows it, the first answer
 * closes it everywhere.
 */
export function IdleDialog(): ReactElement {
  const { data: run } = useApi('timer', 'running')
  const idle = run?.pendingIdle ?? null
  const answer = useApiMutation('timer', 'idleAnswer')
  const away = idle ? fmtMinutes(idle.minutes) : ''
  const reply = (discard: boolean): void => {
    if (!answer.isPending) answer.mutate({ discard })
  }
  return (
    <AlertDialog open={!!idle} onOpenChange={(open) => !open && reply(false)}>
      <AlertDialogContent data-idle-dialog="">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {idle?.reason === 'closed' ? `Vault був закритий ${away}` : `Вас не було ${away}`}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Таймер «{run?.title}» ішов увесь цей час. Залишити ці хвилини в записі чи відкинути їх?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Залишити</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => {
              // Not through onOpenChange: that path means «Залишити».
              e.preventDefault()
              reply(true)
            }}
          >
            Відкинути {away}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
