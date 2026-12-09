import type { ReactElement } from 'react'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { DisabledHint } from '@/components/common/form/disabled-hint'

/**
 * «Оновити іконки»: reads the sites of bookmarks without an icon now (main: up to 50 per press, the longest
 * unchecked first) and says how many got one. Off while «Підтягувати дані сайтів» is off — no request at all.
 */
export function RefreshIconsButton({ enabled }: { enabled: boolean }): ReactElement {
  const refresh = useApiMutation('bookmarks', 'refreshIcons', {
    onSuccess: ({ found, checked, more }) => {
      if (!checked) {
        toast.info('Усі закладки із сайтом уже мають іконки')
        return
      }
      toast.success(`Знайдено іконок: ${found} з ${checked}`, {
        description: more
          ? `Перевірено перші ${checked} — натисніть ще раз для решти`
          : found < checked
            ? 'Решта сайтів не віддала значка — у них лишається буква'
            : undefined
      })
    }
  })
  return (
    <DisabledHint reason={enabled ? undefined : 'Спершу увімкніть «Підтягувати дані сайтів»'}>
      <Button
        variant="soft"
        size="sm"
        data-refresh-icons
        disabled={!enabled || refresh.isPending}
        onClick={() => refresh.mutate(undefined)}
      >
        {refresh.isPending ? (
          <Spinner data-icon="inline-start" />
        ) : (
          <RefreshCw data-icon="inline-start" />
        )}
        Оновити іконки
      </Button>
    </DisabledHint>
  )
}
