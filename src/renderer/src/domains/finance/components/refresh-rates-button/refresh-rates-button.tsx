import type { ReactElement } from 'react'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { DisabledHint } from '@/components/common/form/disabled-hint'

/**
 * «Оновити зараз»: asks the bank for the latest rates (main never asks sooner than the bank renews its list) and says
 * how it went. Off while «Підтягувати курси автоматично» is off — no request at all.
 */
export function RefreshRatesButton({ disabledReason }: { disabledReason?: string }): ReactElement {
  const refresh = useApiMutation('rates', 'refresh', {
    onSuccess: (res) => {
      if (res.ok) toast.success('Курси оновлено')
      else toast.error(res.message)
    }
  })
  return (
    <DisabledHint reason={disabledReason}>
      <Button
        variant="soft"
        size="sm"
        data-refresh-rates
        disabled={!!disabledReason || refresh.isPending}
        onClick={() => refresh.mutate(undefined)}
      >
        {refresh.isPending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <RefreshCw data-icon="inline-start" />
        )}
        Оновити зараз
      </Button>
    </DisabledHint>
  )
}
