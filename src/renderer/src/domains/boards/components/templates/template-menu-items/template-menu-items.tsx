import type { ReactElement } from 'react'
import { LayoutTemplate, Plus, Settings2 } from 'lucide-react'
import type { CardTemplate } from '@shared/domain/boards'
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu'
import { templateSummary } from '../../../model/templates'

/**
 * The board's templates as menu items (the picker under a column and «Нова картка з шаблону» of the column menu).
 * No templates yet — a short hint and «Створити шаблон».
 */
export function TemplateMenuItems({
  templates,
  onPick,
  onManage
}: {
  templates: CardTemplate[]
  onPick: (templateId: string) => void
  onManage: (create?: boolean) => void
}): ReactElement {
  if (!templates.length) {
    return (
      <DropdownMenuGroup>
        <DropdownMenuLabel className="font-normal text-muted-foreground">
          Шаблонів ще немає. Збережіть картку як шаблон або створіть новий.
        </DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onManage(true)}>
          <Plus /> Створити шаблон
        </DropdownMenuItem>
      </DropdownMenuGroup>
    )
  }
  return (
    <>
      <DropdownMenuGroup>
        {templates.map((t) => (
          <DropdownMenuItem key={t.id} onSelect={() => onPick(t.id)} className="items-start">
            <LayoutTemplate className="mt-0.5" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{t.title}</span>
              <span className="truncate text-meta text-muted-foreground">{templateSummary(t)}</span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuGroup>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuItem onSelect={() => onManage()}>
          <Settings2 /> Керувати шаблонами
        </DropdownMenuItem>
      </DropdownMenuGroup>
    </>
  )
}
