import type { ReactElement } from 'react'
import { PROJECT_STATUS_LABEL, type ProjectSummary } from '@shared/domain/crm'
import { PROJECT_STATUS_BADGE } from '@/lib/ui/status-tone'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { projectMenu } from '../../../model/menu'
import { billingTerms } from '../../../model/labels'
import { projectFigures } from '../../../model/project-figures'
import { usePlatformLabel } from '../../../hooks/use-platform-label'
import { ProjectProgress } from '../project-progress'

/**
 * Zones by the row's own width (container queries: the client page and the list beside the AI chat are narrower
 * than the window). Every track that comes after the name is a fixed share of the row, so the bars and the money
 * windows stand in the same columns in every row of a list, whatever the name and the status.
 * - Narrow: a stack — name and «⋯», terms, status, the bar, the windows.
 * - From 36rem: name and status (at the right) on top; the bar under the name, the windows under the status.
 * - From 56rem: one line — name, the status in a column of its own, the bar, «⋯», the windows. «⋯» shows on hover,
 *   so it stands before the windows: at the end of the row its empty column read as a hole.
 */
const ZONES = cn(
  "grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_auto_auto_auto] [grid-template-areas:'title_menu'_'desc_desc'_'badges_badges'_'body_body'_'figures_figures']",
  "@xl:grid-cols-[minmax(0,1fr)_17rem_auto] @xl:grid-rows-[auto_auto_auto] @xl:gap-x-5 @xl:[grid-template-areas:'title_badges_menu'_'desc_badges_menu'_'body_figures_figures']",
  "@4xl:grid-cols-[minmax(0,1fr)_6.5rem_30%_auto_17rem] @4xl:grid-rows-[1fr_auto_auto_1fr] @4xl:[grid-template-areas:'._badges_body_menu_figures'_'title_badges_body_menu_figures'_'desc_badges_body_menu_figures'_'._badges_body_menu_figures']"
)

/**
 * Under the name: «клієнт · умови» after the platform's colour dot — one line, «…» past the row. The platform's
 * name is in the tooltip and for a screen reader: the line is about the client and the terms.
 */
function Terms({
  project: p,
  showClient
}: {
  project: ProjectSummary
  showClient: boolean
}): ReactElement {
  const platform = usePlatformLabel(p.platformId, p.platformName)
  const rest = [showClient ? (p.clientName ?? 'Без клієнта') : null, billingTerms(p)]
    .filter(Boolean)
    .join(' · ')
  return (
    <RecordCard.Description className="line-clamp-1">
      <span title={platform ? `${platform.label} · ${rest}` : rest}>
        {platform && (
          <span className="mr-1.5 inline-flex align-middle">
            {platform.dot}
            <span className="sr-only">{platform.label}: </span>
          </span>
        )}
        {rest}
      </span>
    </RecordCard.Description>
  )
}

/**
 * Project row of a list (/clients › Проєкти, the client page): name and terms, the status, the bar with «50% ·
 * до 20 грудня», the windows «Оплачено» and «Чекаємо» (RecordCard.Figures, as the client cards; «Без
 * оплати» — one window that says so), with «⋯». The whole row opens the project page.
 */
export function ProjectRow({
  project: p,
  showClient = true
}: {
  project: ProjectSummary
  showClient?: boolean
}): ReactElement {
  return (
    <div className="@container">
      <RecordCard menu={bindMenu(projectMenu, p)} layout="row" density="compact" className={ZONES}>
        <RecordCard.Title to={`/projects/${p.id}`} entity={{ type: 'project', id: p.id }}>
          {p.title}
        </RecordCard.Title>
        <Terms project={p} showClient={showClient} />
        <RecordCard.Badges className="mt-2 @xl:mt-0 @xl:self-center @xl:justify-self-end @4xl:justify-self-start">
          <Badge variant={PROJECT_STATUS_BADGE[p.status]}>{PROJECT_STATUS_LABEL[p.status]}</Badge>
        </RecordCard.Badges>
        <RecordCard.Body className="self-center @4xl:mt-0">
          <ProjectProgress p={p} />
        </RecordCard.Body>
        <RecordCard.Figures
          items={projectFigures(p)}
          empty="Без оплати, лише облік часу"
          className="@4xl:mt-0 @4xl:self-center"
        />
        <RecordCard.Menu onHover className="@4xl:-mx-2 @4xl:mt-0 @4xl:self-center" />
      </RecordCard>
    </div>
  )
}
