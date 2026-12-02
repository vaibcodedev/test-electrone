import type { ReactElement } from 'react'
import { CircleCheck, PlugZap } from 'lucide-react'
import { useApiMutation } from '@/lib/query'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

/** «Перевірити підключення» and its answer next to it (not a toast: the result belongs to this section). */
export function AiTestButton({ local }: { local: boolean }): ReactElement {
  const test = useApiMutation('ai', 'test', { silent: true })
  const seconds = test.data
    ? (test.data.ms / 1000).toLocaleString('uk-UA', { maximumFractionDigits: 1 })
    : ''
  return (
    <div className="flex flex-wrap items-center gap-3 pt-1">
      <Button variant="subtle" disabled={test.isPending} onClick={() => test.mutate(undefined)}>
        {test.isPending ? <Spinner /> : <PlugZap />}
        {local ? 'Перевірити, чи запущено' : 'Перевірити підключення'}
      </Button>
      <p role="status" className="min-w-0 flex-1 text-caption" data-testid="ai-test-result">
        {test.isSuccess && (
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <CircleCheck aria-hidden className="size-4 text-success" />
            Працює: {test.data.model}, відповідь за {seconds} с
          </span>
        )}
        {test.isError && <span className="text-destructive">{test.error.message}</span>}
      </p>
    </div>
  )
}
