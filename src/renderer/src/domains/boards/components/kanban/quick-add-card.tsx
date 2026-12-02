import { type ReactElement, useState } from 'react'
import { Plus } from 'lucide-react'
import { MAX } from '@shared/domain/limits'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { Card as UiCard } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { TemplatePicker } from '../templates/template-picker'

/**
 * «Додати картку» under a column: a button, and once open a card-like form that stays for the next card. Beside
 * it — «Нова картка з шаблону» (on a board page; `onOpenCard` opens the made card from its toast).
 */
export function QuickAddCard({
  boardId,
  columnId,
  open,
  onOpenChange,
  onOpenCard
}: {
  boardId: string
  columnId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onOpenCard?: (cardId: string) => void
}): ReactElement {
  const [title, setTitle] = useState('')
  const create = useApiMutation('cards', 'create')
  if (!open) {
    return (
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onOpenChange(true)}
          className="min-w-0 flex-1 justify-start rounded-xl px-2 text-caption font-normal text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <Plus /> Додати картку
        </Button>
        <TemplatePicker columnId={columnId} onOpen={onOpenCard} />
      </div>
    )
  }
  const submit = (): void => {
    if (!title.trim() || create.isPending) return
    // Cleared only after the server accepted it; the field stays open for the next card.
    create.mutate({ boardId, columnId, title: title.trim() }, { onSuccess: () => setTitle('') })
  }
  const cancel = (): void => {
    setTitle('')
    onOpenChange(false)
  }
  // The form is a card in the stack (CardTile's surface), not a bare field: a calm ring on focus instead of the
  // field's border + glow, and the actions under the text, so the next step is visible without knowing Enter.
  return (
    <UiCard className="gap-2 rounded-2xl bg-card p-3 shadow-[0_1px_0_rgb(0_0_0/0.04)] ring-1 ring-border transition-shadow has-[textarea:focus-visible]:ring-ring/60">
      <Textarea
        autoFocus
        rows={2}
        value={title}
        maxLength={MAX.title}
        placeholder="Назва картки"
        onChange={(e) => setTitle(e.target.value)}
        onBlur={(e) => {
          // A click on «Додати» / «Скасувати» moves focus inside the form: only leaving it closes an empty one.
          if (
            !title.trim() &&
            !e.currentTarget.closest('[data-slot=card]')?.contains(e.relatedTarget)
          ) {
            onOpenChange(false)
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            submit()
          }
          if (e.key === 'Escape') cancel()
        }}
        aria-label="Назва нової картки"
        className="min-h-10 rounded-none border-0 bg-transparent p-0 text-body leading-snug hover:border-0 focus-visible:bg-transparent focus-visible:ring-0"
      />
      <div className="flex items-center gap-1.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="xs"
              variant="lime"
              disabled={!title.trim() || create.isPending}
              onClick={submit}
            >
              Додати
            </Button>
          </TooltipTrigger>
          <TooltipContent>Додати картку · Enter</TooltipContent>
        </Tooltip>
        <Button size="xs" variant="ghost" onClick={cancel}>
          Скасувати
        </Button>
        <span className="ml-auto">
          <TemplatePicker columnId={columnId} onOpen={onOpenCard} size="icon-xs" />
        </span>
      </div>
    </UiCard>
  )
}
