import type { ReactElement } from 'react'
import { Star } from 'lucide-react'
import type { DevProject } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { cn } from '@/lib/utils'
import { Toggle } from '@/components/ui/toggle'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

/** ★ in the project card's corner: the project's own «Обране» (the page's «Обрані» chip), beside «⋯». */
export function ProjectFavorite({ project: p }: { project: DevProject }): ReactElement {
  const update = useApiMutation('devProjects', 'update')
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Toggle
          size="icon-xs"
          pressed={p.favorite}
          onPressedChange={(favorite) => update.mutate({ id: p.id, patch: { favorite } })}
          aria-label="Обране"
          className="on:bg-transparent on:text-warn"
        >
          <Star className={cn(p.favorite && 'fill-current')} />
        </Toggle>
      </TooltipTrigger>
      <TooltipContent>{p.favorite ? 'Прибрати з обраного' : 'В обране'}</TooltipContent>
    </Tooltip>
  )
}
