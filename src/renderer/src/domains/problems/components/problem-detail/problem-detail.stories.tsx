import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PROBLEM, PROBLEM_EMPTY } from '../../problems.fixtures'
import { ProblemDetail } from '.'

const meta = {
  title: 'Domains/Problems/ProblemDetail',
  component: ProblemDetail,
  args: { problem: PROBLEM, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-160 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProblemDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Resolved: Story = {}
export const NearlyEmpty: Story = { args: { problem: PROBLEM_EMPTY } }
