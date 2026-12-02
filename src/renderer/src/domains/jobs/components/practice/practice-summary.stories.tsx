import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PracticeSummary } from './practice-summary'

const meta = {
  title: 'Domains/Jobs/Practice/PracticeSummary',
  component: PracticeSummary,
  args: {
    uniqueTotal: 12,
    done: 14,
    results: { 0: 2, 1: 3, 2: 6, 3: 3 },
    busy: false,
    onExtra: () => undefined,
    onExit: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex justify-center p-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PracticeSummary>

export default meta
type Story = StoryObj<typeof meta>

export const Finished: Story = {}
export const Busy: Story = { args: { busy: true } }
export const AllEasy: Story = { args: { results: { 0: 0, 1: 0, 2: 0, 3: 14 } } }
