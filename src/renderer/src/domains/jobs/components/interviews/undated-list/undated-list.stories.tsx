import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Application } from '@shared/domain/jobs'
import { APPLICATION } from '../../jobs.fixtures'
import { UndatedList } from './'

const many = (count: number): Application[] =>
  Array.from({ length: count }, (_, i) => ({
    ...APPLICATION,
    id: `a${i}`,
    status: i % 2 ? 'test' : 'interview',
    nextStage: null
  }))

/** Vacancies in «Співбесіда» / «Тестове» with nothing in the calendar. A long list renders only the rows near the screen. */
const meta = {
  title: 'Domains/Jobs/Interviews/UndatedList',
  component: UndatedList,
  decorators: [
    (Story): ReactElement => (
      <div data-windowed-scroller className="h-96 max-w-2xl overflow-y-auto">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof UndatedList>

export default meta
type Story = StoryObj<typeof meta>

export const Few: Story = { args: { applications: many(2) } }
export const Long: Story = { args: { applications: many(100) } }
