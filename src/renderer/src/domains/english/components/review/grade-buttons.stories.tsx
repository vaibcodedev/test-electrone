import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { GradeButtons } from './grade-buttons'

const meta = {
  title: 'Domains/English/GradeButtons',
  component: GradeButtons,
  args: { revealed: true, busy: false, onGrade: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-160">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GradeButtons>

export default meta
type Story = StoryObj<typeof meta>

export const Revealed: Story = {}
export const Busy: Story = { args: { busy: true } }
export const BeforeAnswer: Story = { args: { revealed: false } }
export const GrammarRule: Story = { args: { revealed: false, rule: true } }
