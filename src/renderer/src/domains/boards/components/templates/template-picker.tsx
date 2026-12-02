import type { ReactElement } from 'react'
import { LayoutTemplate } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useCardTemplates } from '../../hooks/use-card-templates'
import { useCardFromTemplate } from '../../hooks/use-card-from-template'
import { TemplateMenuItems } from './template-menu-items'

/** «Нова картка з шаблону» beside «Додати картку»: an icon button with the board's templates. */
export function TemplatePicker({
  columnId,
  onOpen,
  size = 'icon-sm'
}: {
  columnId: string
  onOpen?: (cardId: string) => void
  size?: 'icon-sm' | 'icon-xs'
}): ReactElement | null {
  const ctx = useCardTemplates()
  const pick = useCardFromTemplate(columnId, onOpen)
  if (!ctx) return null
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size={size}
              aria-label="Нова картка з шаблону"
              className="shrink-0 text-muted-foreground hover:bg-card hover:text-foreground"
            >
              <LayoutTemplate />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Нова картка з шаблону</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel>Нова картка з шаблону</DropdownMenuLabel>
        <TemplateMenuItems templates={ctx.templates} onPick={pick} onManage={ctx.manage} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
