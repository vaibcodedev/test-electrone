import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/**
 * Icon-only action in a row or toolbar: `ghost` `icon-xs` button whose `label` is both the
 * aria-label and the tooltip (docs/design-system.md → Кнопки: у иконочной кнопки обязателен
 * `aria-label` и `Tooltip`). Other Button props (`disabled`, `data-*`, handlers) pass through.
 * `icon-sm` — record headers; `shortcut` is shown in the tooltip only, the spoken name stays the label.
 * `variant` where the place asks for another look (a soft menu trigger, the lime half of a split button); as the
 * child of a `DropdownMenuTrigger asChild` the trigger's props reach the button.
 */
export function IconAction({
  label,
  children,
  variant = 'ghost',
  size = 'icon-xs',
  shortcut,
  ...props
}: {
  label: string
  children: ReactNode
  variant?: 'ghost' | 'soft' | 'subtle' | 'lime' | 'code'
  size?: 'icon-xs' | 'icon-sm' | 'icon'
  shortcut?: string
} & Omit<
  ComponentProps<typeof Button>,
  'variant' | 'size' | 'aria-label' | 'children'
>): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={variant} size={size} aria-label={label} {...props}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {label}
        {shortcut ? ` · ${shortcut}` : ''}
      </TooltipContent>
    </Tooltip>
  )
}
