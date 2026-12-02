import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useWordFilters } from '../../hooks/use-word-filters'
import { STATS } from '../english.fixtures'
import { WordFilters } from './word-filters'

function Connected({ byStage }: { byStage: typeof STATS.byStage }): ReactElement {
  const filters = useWordFilters()
  return <WordFilters filters={filters} byStage={byStage} />
}

const meta = {
  title: 'Domains/English/WordFilters',
  component: Connected,
  args: { byStage: STATS.byStage }
} satisfies Meta<typeof Connected>

export default meta
type Story = StoryObj<typeof meta>

export const AllStages: Story = {}
export const OnlyNew: Story = {
  args: { byStage: { new: 12, learning: 0, review: 0, mastered: 0 } }
}
