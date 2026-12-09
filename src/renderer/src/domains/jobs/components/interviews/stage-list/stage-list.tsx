import type { ReactElement } from 'react'
import type { StageWithApplication } from '@shared/domain/jobs'
import { ItemGroup } from '@/components/ui/item'
import { WindowSpacer, useWindowedRows } from '@/components/common/data/window-spacer'
import { INTERVIEW_ROW_ESTIMATE, INTERVIEW_WINDOW_FROM } from '../../../model/constants'
import { StageItem } from '../stage-item'

const stageKey = (s: StageWithApplication): string => s.id

/** Upcoming stages of one group («Сьогодні», «Завтра»…): a long group renders only the rows near the screen. */
export function StageList({ stages }: { stages: StageWithApplication[] }): ReactElement {
  const { bodyRef, rows, before, after } = useWindowedRows(
    stages,
    stageKey,
    INTERVIEW_ROW_ESTIMATE,
    { from: INTERVIEW_WINDOW_FROM, overscan: 6, gap: 8 }
  )
  return (
    <ItemGroup ref={bodyRef} className="gap-2">
      <WindowSpacer height={before} />
      {rows.map(({ item, key, measure }) => (
        <StageItem key={key} stage={item} measure={measure} />
      ))}
      <WindowSpacer height={after} />
    </ItemGroup>
  )
}
