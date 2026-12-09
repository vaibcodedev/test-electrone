import type { ReactElement } from 'react'
import type { DepsReport } from '@shared/domain/dev-deps'
import { cn } from '@/lib/utils'
import { StatTile, StatTileRow } from '@/components/common/data/stat-tile'
import { outdatedHint, severityHint } from '../../../model/deps'

/** A figure coloured only when it is not zero: neutral, warning or danger; a zero stays quiet. */
function Figure({ n, tone }: { n: number; tone: 'neutral' | 'warn' | 'danger' }): ReactElement {
  return (
    <span
      className={cn(
        n === 0 && 'text-muted-foreground',
        n > 0 && tone === 'warn' && 'text-warn',
        n > 0 && tone === 'danger' && 'text-destructive'
      )}
    >
      {n}
    </span>
  )
}

/**
 * The numbers of a dependency check as three low tiles (StatTileRow): «Застарілих пакетів», «Вразливостей»,
 * «Критичних», each with what it is made of under it. Colour only where there is something: vulnerabilities —
 * warning, critical — danger, outdated packages stay neutral. A command that did not answer shows «невідомо».
 */
export function DepsStats({ report }: { report: DepsReport }): ReactElement {
  const v = report.vulnerabilities
  return (
    <StatTileRow className="@sm:grid-cols-3">
      <StatTile
        size="compact"
        label="Застарілих пакетів"
        value={report.outdated && <Figure n={report.outdated.length} tone="neutral" />}
        empty={report.outdated ? undefined : 'невідомо'}
        hint={outdatedHint(report)}
      />
      <StatTile
        size="compact"
        label="Вразливостей"
        value={v && <Figure n={v.total} tone="warn" />}
        empty={v ? undefined : 'невідомо'}
        hint={severityHint(report)}
      />
      <StatTile
        size="compact"
        label="Критичних"
        value={v && <Figure n={v.critical} tone="danger" />}
        empty={v ? undefined : 'невідомо'}
        hint={v && v.critical > 0 ? 'оновіть їх першими' : 'немає'}
      />
    </StatTileRow>
  )
}
