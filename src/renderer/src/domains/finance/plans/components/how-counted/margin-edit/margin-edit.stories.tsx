import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST } from '../../plans.fixtures'
import { MarginEdit } from './margin-edit'

const meta = {
  title: 'Domains/Finance/Plans/MarginEdit',
  component: MarginEdit,
  args: { f: FORECAST, settings: CONTEXT.settings },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MarginEdit>

export default meta
type Story = StoryObj<typeof meta>

export const WithMargin: Story = {}
export const NoMargin: Story = { args: { settings: { ...CONTEXT.settings, margin: 0 } } }
