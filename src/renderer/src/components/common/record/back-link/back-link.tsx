import { useContext, type ReactElement } from 'react'
import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { BackFitContext } from './back-fit'

/** The parent record after the list: «← Проєкти › Клієнт». */
export interface BackTrail {
  to: string
  label: string
}

/**
 * The way back from a record that is a page of its own (a checklist, a client, a project, a moodboard, a component):
 * «← Чек-листи» first in the record's header row (`RecordActions back`), its text flush with the title's left edge.
 * `to` — a plain link; `onClick` — an exit that asks first («Зберегти зміни?»). `trail` — the parent record, cut with
 * «…» when the row is tight. `closesDetail` — Esc goes back here (a page without ✕).
 * In a tight header (BackFitContext from RecordActions) the parent record goes first, then the word: the arrow alone
 * keeps a 32px target, the name in its tooltip and read aloud (like «Редагувати» in EditToggle).
 */
export function BackLink({
  label,
  to,
  onClick,
  trail,
  closesDetail,
  className
}: {
  label: string
  to?: string
  onClick?: () => void
  trail?: BackTrail
  closesDetail?: boolean
  className?: string
}): ReactElement {
  const fit = useContext(BackFitContext)
  const icon = fit === 'icon'
  const content = (
    <>
      <ArrowLeft className="size-4 shrink-0" />
      <span className={cn(icon && 'sr-only')}>{label}</span>
    </>
  )
  const link = cn('inline-flex h-8 items-center gap-1 whitespace-nowrap', icon && 'w-8')
  return (
    <Breadcrumb
      className={cn('min-w-0', className)}
      // Read by RecordActions (use-header-fit.ts): a new label or parent is measured again at full width.
      data-back-key={`${label}›${trail?.label ?? ''}`}
      data-back-trail={trail ? '' : undefined}
    >
      <BreadcrumbList className="flex-nowrap gap-1.5 text-caption sm:gap-1.5">
        <BreadcrumbItem className="shrink-0" data-back-item>
          <Tooltip>
            <TooltipTrigger asChild>
              <BreadcrumbLink asChild>
                {to ? (
                  <Link to={to} className={link} data-close-detail={closesDetail || undefined}>
                    {content}
                  </Link>
                ) : (
                  <button
                    type="button"
                    className={cn(link, 'cursor-pointer')}
                    onClick={onClick}
                    data-close-detail={closesDetail || undefined}
                  >
                    {content}
                  </button>
                )}
              </BreadcrumbLink>
            </TooltipTrigger>
            {icon && <TooltipContent>{label}</TooltipContent>}
          </Tooltip>
        </BreadcrumbItem>
        {trail && fit === 'full' && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbLink asChild>
                <Link to={trail.to} className="truncate" title={trail.label} data-back-trail-link>
                  {trail.label}
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  )
}
