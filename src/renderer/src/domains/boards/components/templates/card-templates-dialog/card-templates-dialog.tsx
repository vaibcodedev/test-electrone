import { useState, type ReactElement } from 'react'
import { LayoutTemplate, Pencil, Plus, Trash2 } from 'lucide-react'
import type { CardTemplate } from '@shared/domain/boards'
import { CARD_TEMPLATES_MAX } from '@shared/domain/boards'
import { useApiMutation } from '@/api/query'
import { Confirm } from '@/components/common/feedback/confirm'
import { EmptyState } from '@/components/common/feedback/empty-state'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle
} from '@/components/ui/item'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { templateSummary } from '../../../model/templates'
import { CardTemplateDialog } from '../card-template-dialog'

/** «Шаблони карток» of a board: the list with «Змінити» / «Видалити», «Створити шаблон». */
export function CardTemplatesDialog({
  boardId,
  templates,
  open,
  onOpenChange
}: {
  boardId: string
  templates: CardTemplate[]
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  // The form over the list: the template stays set while it closes (its title doesn't flip during the exit).
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<CardTemplate | null>(null)
  const edit = (t: CardTemplate | null): void => {
    setEditing(t)
    setFormOpen(true)
  }
  const remove = useApiMutation('boards', 'removeTemplate', { successMessage: 'Шаблон видалено' })
  const full = templates.length >= CARD_TEMPLATES_MAX
  const create = (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={full ? 0 : undefined} className="inline-flex rounded-full">
          <Button variant="soft" disabled={full} onClick={() => edit(null)}>
            <Plus /> Створити шаблон
          </Button>
        </span>
      </TooltipTrigger>
      {full && (
        <TooltipContent>
          Не більше {CARD_TEMPLATES_MAX} шаблонів на дошці — видаліть зайві
        </TooltipContent>
      )}
    </Tooltip>
  )
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex flex-col overflow-hidden sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display text-heading">Шаблони карток</DialogTitle>
            <DialogDescription>
              Готові заготовки для повторюваних задач цієї дошки: «Нова картка з шаблону» під
              колонкою або в її меню.
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            {templates.length ? (
              <ItemGroup className="gap-1.5" data-card-templates>
                {templates.map((t) => (
                  <Item key={t.id} variant="muted" size="sm">
                    <ItemContent className="min-w-0">
                      <ItemTitle className="w-full truncate">{t.title}</ItemTitle>
                      <ItemDescription>{templateSummary(t)}</ItemDescription>
                    </ItemContent>
                    <ItemActions>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Змінити шаблон «${t.title}»`}
                        onClick={() => edit(t)}
                      >
                        <Pencil />
                      </Button>
                      <Confirm
                        title={`Видалити шаблон «${t.title}»?`}
                        description="Картки, вже створені з нього, залишаться."
                        onConfirm={() => remove.mutate({ boardId, id: t.id })}
                      >
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Видалити шаблон «${t.title}»`}
                        >
                          <Trash2 />
                        </Button>
                      </Confirm>
                    </ItemActions>
                  </Item>
                ))}
              </ItemGroup>
            ) : (
              <EmptyState
                icon={LayoutTemplate}
                title="Шаблонів ще немає"
                hint="Створіть шаблон тут або збережіть готову картку: меню картки → «Зберегти як шаблон»."
                className="py-8"
              />
            )}
          </DialogBody>
          <DialogFooter>
            {create}
            <Button variant="lime" onClick={() => onOpenChange(false)}>
              Готово
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <CardTemplateDialog
        boardId={boardId}
        template={editing}
        open={formOpen}
        onOpenChange={setFormOpen}
      />
    </>
  )
}
