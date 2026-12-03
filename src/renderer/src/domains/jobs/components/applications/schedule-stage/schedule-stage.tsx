import { useEffect, type ReactElement } from 'react'
import { AddStageDialog } from '../add-stage-dialog'
import { useScheduleStore } from '../../../model/schedule-stage'

/** Mount once per page that can change vacancy statuses. */
export function ScheduleStageHost(): ReactElement {
  const request = useScheduleStore((s) => s.request)
  const close = useScheduleStore((s) => s.close)
  useEffect(() => {
    useScheduleStore.setState((s) => ({ hosts: s.hosts + 1 }))
    return () =>
      // The last host gone: a question still open goes with it.
      useScheduleStore.setState((s) => ({
        hosts: s.hosts - 1,
        request: s.hosts > 1 ? s.request : null
      }))
  }, [])
  return (
    <AddStageDialog
      applicationId={request?.applicationId ?? ''}
      open={!!request}
      onOpenChange={(o) => !o && close()}
      defaultKind={request?.kind ?? 'screening'}
      title={request?.title}
      context={request?.context}
      cancelLabel="Пізніше"
    />
  )
}
