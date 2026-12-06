import { useState, type ReactElement } from 'react'
import { CalendarDays } from 'lucide-react'
import { differenceInCalendarDays } from 'date-fns'
import { BILLING_LABEL, PROJECT_STATUS_LABEL, type ProjectSummary } from '@shared/domain/crm'
import { fmtDay } from '@/lib/format/format'
import { PROJECT_STATUS_BADGE } from '@/lib/ui/status-tone'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { projectMenu } from '../../../model/menu'
import { PlatformName } from '../../platform/platform-name'
import { ProjectMoney } from '../project-money'

/**
 * A list row of three zones instead of RecordCard's stacked areas: name and «клієнт · оплата · платформа» on the
 * left (centred as a pair), money in the middle, status and deadline on the right, «⋯» last. The zones need the
 * row's own width (@2xl container query: the client page beside the AI chat is narrower than the window);
 * a narrower row keeps RecordCard's stack with the status line under the money.
 */
const ZONES =
  "@2xl:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_9.5rem_auto] @2xl:grid-rows-[1fr_auto_auto_1fr] @2xl:gap-x-6 @2xl:[grid-template-areas:'._body_meta_menu'_'title_body_meta_menu'_'desc_body_meta_menu'_'._body_meta_menu']"

/** Project row of a list (/clients › Проєкти, the client page): the whole row opens the project page. */
export function ProjectRow({
  project: p,
  showClient = true
}: {
  project: ProjectSummary
  showClient?: boolean
}): ReactElement {
  const [today] = useState(() => Date.now())
  const daysLeft = p.dueAt !== null ? differenceInCalendarDays(p.dueAt, today) : null
  const live = p.status === 'active' || p.status === 'lead'
  const tone =
    live && daysLeft !== null && daysLeft <= 3
      ? daysLeft < 0
        ? 'text-destructive'
        : 'text-warn'
      : undefined
  return (
    <div className="@container">
      <RecordCard menu={bindMenu(projectMenu, p)} layout="row" density="compact" className={ZONES}>
        <RecordCard.Title to={`/projects/${p.id}`} entity={{ type: 'project', id: p.id }}>
          {p.title}
        </RecordCard.Title>
        {/* The platform's colour dot is its separator: no «·» before it. */}
        <RecordCard.Description className="line-clamp-1">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="truncate">
              {showClient && `${p.clientName ?? 'Без клієнта'} · `}
              {BILLING_LABEL[p.billing]}
            </span>
            <PlatformName platformId={p.platformId} name={p.platformName} className="shrink-0" />
          </span>
        </RecordCard.Description>
        <RecordCard.Body className="mt-2 self-center @2xl:mt-0">
          <ProjectMoney p={p} />
        </RecordCard.Body>
        <RecordCard.Meta className="mt-2 flex-wrap items-center gap-x-3 gap-y-1 text-caption @2xl:mt-0 @2xl:flex-col @2xl:items-end @2xl:justify-center">
          <Badge variant={PROJECT_STATUS_BADGE[p.status]}>{PROJECT_STATUS_LABEL[p.status]}</Badge>
          {p.dueAt !== null && (
            <span className={cn('flex items-center gap-1.5 whitespace-nowrap', tone)}>
              <CalendarDays aria-hidden className="size-4" />
              до {fmtDay(p.dueAt)}
            </span>
          )}
        </RecordCard.Meta>
        <RecordCard.Menu onHover className="mt-0 self-center" />
      </RecordCard>
    </div>
  )
}
