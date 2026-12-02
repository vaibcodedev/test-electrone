import type { ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** Soft, not lime: N on this page presses «Завантажити», the screen's one lime button. */
export function NewMoodboardButton({
  create,
  pending
}: {
  create: () => void
  pending: boolean
}): ReactElement {
  return (
    <Button
      variant="soft"
      size="sm"
      className="ml-auto shrink-0"
      disabled={pending}
      onClick={create}
    >
      <Plus /> Нова добірка
    </Button>
  )
}
