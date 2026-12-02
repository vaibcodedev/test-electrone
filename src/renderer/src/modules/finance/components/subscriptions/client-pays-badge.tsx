import type { ReactElement } from 'react'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

export function ClientPaysBadge(): ReactElement {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="info" tabIndex={0}>
          Платить клієнт
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-64">
        Не рахується в моїх витратах і підсумках — лише нагадування в списку й календарі.
      </TooltipContent>
    </Tooltip>
  )
}
