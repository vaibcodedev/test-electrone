import type { ReactElement } from 'react'
import { Eraser } from 'lucide-react'
import { toast } from 'sonner'
import { useApi, useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { Confirm } from '@/components/common/feedback/confirm'

const plural = (n: number): string => {
  const last = n % 10
  if (n % 100 >= 11 && n % 100 <= 14) return 'порожніх закладок'
  if (last === 1) return 'порожня закладка'
  return last >= 2 && last <= 4 ? 'порожні закладки' : 'порожніх закладок'
}

/**
 * «Є N порожніх закладок без посилання»: stubs with no address, no text, no tags and no marks (the app's own title
 * at most). «Прибрати» moves them to the trash after a confirmation; nothing the person wrote is ever among them.
 */
export function EmptyStubsNotice(): ReactElement | null {
  const { data: count = 0 } = useApi('bookmarks', 'emptyCount')
  const remove = useApiMutation('bookmarks', 'removeEmpty', {
    onSuccess: (n) => toast.success(`Порожніх закладок у кошику: ${n}`)
  })
  if (!count) return null
  return (
    <div
      data-empty-stubs
      className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-2 text-caption text-muted-foreground"
    >
      <span className="min-w-0 flex-1">
        Є {count} {plural(count)} без посилання й тексту
      </span>
      <Confirm
        title="Прибрати порожні закладки?"
        description="Це закладки без посилання, тексту, міток і позначок. Вони підуть у кошик, звідти їх можна повернути."
        confirmLabel="Прибрати"
        onConfirm={() => remove.mutate(undefined)}
      >
        <Button variant="soft" size="xs" className="shrink-0">
          <Eraser data-icon="inline-start" />
          Прибрати
        </Button>
      </Confirm>
    </div>
  )
}
