import { useState, type ReactElement } from 'react'
import { Link } from 'react-router'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import type { Credential } from '@shared/domain/credentials'
import { ENTITY_META } from '@shared/entity-types'
import { cn } from '@/lib/utils'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { type CredentialOwner, type OwnerChoice } from '../../../model/types'
import { CredentialList } from '../credential-list'

/**
 * One owner's accesses on the client page — «Загальні» or a project — under a folding header (`ghost sm` with the
 * chevron and the count, like the boards row of «Галерея»), the project's ↗ beside it. Open by default and while
 * the section is searched (`forceOpen`: a match is never hidden in a folded group).
 */
export function CredentialGroup({
  project,
  items,
  owner,
  owners,
  forceOpen = false
}: {
  /** null — the client's own («Загальні»). */
  project: { id: string; title: string } | null
  items: readonly Credential[]
  owner: CredentialOwner
  owners?: OwnerChoice
  forceOpen?: boolean
}): ReactElement {
  const [open, setOpen] = useState(true)
  const shown = open || forceOpen
  const name = project ? `Проєкт: ${project.title}` : 'Загальні'
  return (
    <Collapsible
      open={shown}
      // While searching the group stays open: a click there would only flip a state nobody sees.
      onOpenChange={(o) => !forceOpen && setOpen(o)}
      className="flex min-w-0 flex-col"
      data-credential-group={project?.id ?? 'client'}
    >
      <div className="flex h-8 min-w-0 items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="-ml-3 min-w-0 shrink">
                <ChevronDown
                  aria-hidden
                  className={cn(
                    'transition-transform duration-200 ease-soft',
                    !shown && '-rotate-90'
                  )}
                />
                <span className="min-w-0 truncate">{name}</span>
                <span className="text-muted-foreground tabular-nums">{items.length}</span>
              </Button>
            </CollapsibleTrigger>
          </TooltipTrigger>
          <TooltipContent>{shown ? `Згорнути: ${name}` : `Розгорнути: ${name}`}</TooltipContent>
        </Tooltip>
        {project && (
          <IconAction label={`Відкрити проєкт «${project.title}»`} asChild>
            <Link to={ENTITY_META.project.route(project.id)}>
              <ArrowUpRight />
            </Link>
          </IconAction>
        )}
      </div>
      <CollapsibleContent>
        <div className="pt-2">
          <CredentialList items={items} owner={owner} owners={owners} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
