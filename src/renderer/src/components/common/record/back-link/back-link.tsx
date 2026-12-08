import type { ReactElement } from 'react'
import { Link } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbSeparator
} from '@/components/ui/breadcrumb'
import { cn } from '@/lib/utils'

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
  const content = (
    <>
      <ArrowLeft className="size-4 shrink-0" /> {label}
    </>
  )
  const link = 'inline-flex h-8 items-center gap-1 whitespace-nowrap'
  return (
    <Breadcrumb className={cn('min-w-0', className)}>
      <BreadcrumbList className="flex-nowrap gap-1.5 text-caption sm:gap-1.5">
        <BreadcrumbItem className="shrink-0">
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
        </BreadcrumbItem>
        {trail && (
          <>
            <BreadcrumbSeparator />
            <BreadcrumbItem className="min-w-0">
              <BreadcrumbLink asChild>
                <Link to={trail.to} className="truncate" title={trail.label}>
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
