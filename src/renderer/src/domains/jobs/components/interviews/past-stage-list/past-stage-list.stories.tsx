import { useMemo, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { StageWithApplication } from '@shared/domain/jobs'
import { usePresenceList } from '@/hooks/ui/use-presence-list'
import { STAGE_ROWS } from '../../jobs.fixtures'
import { PastStageList } from './'

const stageKey = (s: StageWithApplication): string => s.id

function History({ count }: { count: number }): ReactElement {
  const stages = useMemo(
    () => Array.from({ length: count }, (_, i) => ({ ...STAGE_ROWS[1], id: `s${i}` })),
    [count]
  )
  const entries = usePresenceList(stages, stageKey)
  return (
    <div data-windowed-scroller className="h-96 max-w-2xl overflow-y-auto">
      <PastStageList entries={entries} />
    </div>
  )
}

/** The history of «Співбесіди» with outcomes. A long one renders only the rows near the screen. */
const meta = {
  title: 'Domains/Jobs/Interviews/PastStageList',
  component: PastStageList
} satisfies Meta<typeof PastStageList>

export default meta
type Story = StoryObj<typeof meta>

export const Few: Story = {
  args: { entries: [] },
  render: (): ReactElement => <History count={3} />
}
export const Long: Story = {
  args: { entries: [] },
  render: (): ReactElement => <History count={90} />
}
