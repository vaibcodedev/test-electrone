import type { ReactElement } from 'react'
import { Sparkles } from 'lucide-react'
import type { TagSuggestionsState } from '@/hooks/record/use-tag-suggestions'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

/** The action of the «Мітки» section label (outline xs, like «Зв’язати» and «Додати файл»). */
export function SuggestTagsButton({ state }: { state: TagSuggestionsState }): ReactElement | null {
  if (!state.available) return null
  return (
    <Button variant="outline" size="xs" disabled={state.pending} onClick={state.ask}>
      {state.pending ? <Spinner className="size-3.5" /> : <Sparkles />}
      Запропонувати мітки
    </Button>
  )
}
