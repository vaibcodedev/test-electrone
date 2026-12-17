import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { PROBLEM, PROBLEM_EMPTY, PROBLEM_LONG, PROBLEM_OPEN } from '../../problems.fixtures'
import { problemMenu } from '../../model/menu'
import { ProblemRow } from '.'

const noop = (): void => undefined

const meta = {
  title: 'Domains/Problems/ProblemRow',
  component: ProblemRow,
  args: {
    problem: PROBLEM,
    active: false,
    onOpen: noop,
    menu: bindMenu(problemMenu, PROBLEM, { onOpen: noop })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProblemRow>

export default meta
type Story = StoryObj<typeof meta>

export const Resolved: Story = {}
/** Only the unresolved state is marked, as a badge. */
export const Unresolved: Story = { args: { problem: PROBLEM_OPEN } }
export const Active: Story = { args: { active: true } }
export const NearlyEmpty: Story = { args: { problem: PROBLEM_EMPTY } }
export const LongText: Story = { args: { problem: PROBLEM_LONG } }
/** An open row without text: the same words, on ink. */
export const NearlyEmptyActive: Story = { args: { problem: PROBLEM_EMPTY, active: true } }
