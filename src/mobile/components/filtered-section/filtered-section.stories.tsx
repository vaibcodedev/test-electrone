import type { Meta, StoryObj } from '@storybook/react-vite'
import { sectionView } from '../../model/sections'
import { SAMPLE_SNAPSHOT, sampleSection } from '../../model/story-samples'
import { SAMPLE_WORK_SNAPSHOT } from '../../model/story-samples-work'
import { FilteredSection } from './filtered-section'

const meta = {
  title: 'Mobile/FilteredSection',
  component: FilteredSection,
  args: { section: sampleSection('ideas'), sections: SAMPLE_SNAPSHOT.sections }
} satisfies Meta<typeof FilteredSection>

export default meta
type Story = StoryObj<typeof meta>

export const Ideas: Story = {}

export const Debts: Story = { args: { section: sampleSection('debts') } }

const work = (id: Parameters<typeof sectionView>[0]): Story => ({
  args: {
    section: sectionView(id, SAMPLE_WORK_SNAPSHOT.sections)!,
    sections: SAMPLE_WORK_SNAPSHOT.sections,
    canAdd: true
  }
})

/** Проблеми: solved and still looked for, a long name. */
export const Problems: Story = work('problems')

/** Календар of the next days: today's call, a card's deadline, an interview, a later event. */
export const Calendar: Story = work('calendar')

/** Дошки: every column of a board, a high-priority card with sub-tasks, an overdue one, a done one. */
export const Boards: Story = work('boards')

/** Вакансії: the nearest interview over the active and the closed vacancies. */
export const Jobs: Story = work('jobs')

export const Proposals: Story = work('proposals')

export const RedFlags: Story = work('redflags')

/** Цілі: only read (no «Додати»). */
export const Goals: Story = work('goals')

export const Portfolio: Story = work('portfolio')
