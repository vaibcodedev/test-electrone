import type { ReactElement } from 'react'
import { PROJECT_STATUS_LABEL, type ProjectSummary } from '@shared/domain/crm'
import { PROJECT_STATUS_BADGE } from '@/lib/ui/status-tone'
import { Badge } from '@/components/ui/badge'
import { RecordCard } from '@/components/common/record/record-card'
import { bindMenu } from '@/components/common/record-menu'
import { projectMenu } from '../../../model/menu'
import { billingTerms } from '../../../model/labels'
import { projectFigures } from '../../../model/project-figures'
import { usePlatformLabel } from '../../../hooks/use-platform-label'
import { PlatformDot } from '../../platform/platform-dot'
import { ProjectProgress } from '../project-progress'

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
            <PlatformDot color={platform.color} />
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
    <RecordCard menu={bindMenu(projectMenu, p)} layout="table" density="compact">
      <RecordCard.Title to={`/projects/${p.id}`} entity={{ type: 'project', id: p.id }}>
        {p.title}
      </RecordCard.Title>
      <Terms project={p} showClient={showClient} />
      <RecordCard.Badges>
        <Badge variant={PROJECT_STATUS_BADGE[p.status]}>{PROJECT_STATUS_LABEL[p.status]}</Badge>
      </RecordCard.Badges>
      <RecordCard.Body>
        <ProjectProgress p={p} />
      </RecordCard.Body>
      <RecordCard.Figures items={projectFigures(p)} empty="Без оплати, лише облік часу" />
      <RecordCard.Menu onHover />
    </RecordCard>
  )
}
