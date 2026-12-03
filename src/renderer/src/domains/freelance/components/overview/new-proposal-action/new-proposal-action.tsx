import { type ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { ChevronDown, Plus } from 'lucide-react'
import type { Platform } from '@shared/domain/freelance'
import { Button } from '@/components/ui/button'
import { ButtonGroup, ButtonGroupSeparator } from '@/components/ui/button-group'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { IconAction } from '@/components/common/actions/icon-action'

const newProposalUrl = (platformId: string): string =>
  `/freelance/p/${platformId}?tab=proposals&new=1`

/**
 * The one lime action of the overview: «Відгук» on the first platform; with several platforms a
 * split button whose menu picks the platform. `N` presses the main half (first lime in the header).
 */
export function NewProposalAction({ platforms }: { platforms: Platform[] }): ReactElement | null {
  const navigate = useNavigate()
  const first = platforms[0]
  if (!first) return null
  const main = (
    <Button variant="lime" onClick={() => navigate(newProposalUrl(first.id))}>
      <Plus /> Відгук
    </Button>
  )
  if (platforms.length === 1) return main
  return (
    <ButtonGroup>
      <Tooltip>
        <TooltipTrigger asChild>{main}</TooltipTrigger>
        <TooltipContent>Відгук на {first.name}</TooltipContent>
      </Tooltip>
      <ButtonGroupSeparator className="bg-lime-foreground/15" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconAction label="Обрати платформу" variant="lime" size="icon">
            <ChevronDown />
          </IconAction>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {platforms.map((p) => (
            <DropdownMenuItem key={p.id} onSelect={() => navigate(newProposalUrl(p.id))}>
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: p.color ?? 'var(--muted-foreground)' }}
              />
              {p.name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </ButtonGroup>
  )
}
