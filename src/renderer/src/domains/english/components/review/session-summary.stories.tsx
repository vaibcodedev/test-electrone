import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SessionSummary } from './session-summary'

const meta = {
  title: 'Domains/English/SessionSummary',
  component: SessionSummary,
  args: { extra: false, uniqueTotal: 14, done: 17, results: { 0: 3, 1: 4, 2: 8, 3: 2 } },
  decorators: [
    (Story): ReactElement => (
      <div className="flex flex-col items-center">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof SessionSummary>

export default meta
type Story = StoryObj<typeof meta>

export const Session: Story = {}
export const ExtraPractice: Story = { args: { extra: true } }
export const AllEasy: Story = {
  args: { uniqueTotal: 1, done: 1, results: { 0: 0, 1: 0, 2: 0, 3: 1 } }
}
