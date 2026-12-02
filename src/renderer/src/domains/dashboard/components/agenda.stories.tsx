import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { AGENDA } from '../dashboard.fixtures'
import { Agenda } from './agenda'

const meta = {
  title: 'Domains/Dashboard/Agenda',
  component: Agenda,
  args: { items: AGENDA, className: 'col-span-6' },
  decorators: [
    (Story): ReactElement => (
      <div className="grid w-4xl grid-cols-12 gap-3">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Agenda>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { items: [] } }
