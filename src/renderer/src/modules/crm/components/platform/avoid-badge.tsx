import { type ReactElement } from 'react'
import { Link } from 'react-router'
import { Flag } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

/**
 * Destructive badge for clients marked «Не працювати», pointing to the red flags list. The record header
 * passes another `label`: its status select already says «Не працювати».
 */
export function AvoidBadge({
  className,
  link = true,
  label = 'Не працювати'
}: {
  className?: string
  link?: boolean
  label?: string
}): ReactElement {
  if (!link) {
    return (
      <Badge variant="destructive" className={cn('gap-1', className)}>
        <Flag /> {label}
      </Badge>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="destructive" className={cn('gap-1', className)} asChild>
          <Link to="/freelance/flags">
            <Flag /> {label}
          </Link>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>Клієнт у стоп-листі — див. «Червоні прапорці»</TooltipContent>
    </Tooltip>
  )
}
