import type { ReactElement } from 'react'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

/**
 * «Оновити дані сайту»: reads the site's title, description, favicon and picture again (a title or description
 * the person wrote stays). Off in Settings — the error says where to turn it on.
 */
export function RefreshSiteButton({ id }: { id: string }): ReactElement {
  const refresh = useApiMutation('bookmarks', 'refreshMeta', {
    onSuccess: ({ ok }) => {
      if (ok) toast.success('Дані сайту оновлено')
      else toast.error('Сайт не віддав своїх даних — спробуйте пізніше')
    }
  })
  return (
    <Button
      variant="soft"
      size="sm"
      className="w-full"
      disabled={refresh.isPending}
      onClick={() => refresh.mutate(id)}
    >
      {refresh.isPending ? (
        <Spinner data-icon="inline-start" />
      ) : (
        <RefreshCw data-icon="inline-start" />
      )}
      Оновити дані сайту
    </Button>
  )
}
