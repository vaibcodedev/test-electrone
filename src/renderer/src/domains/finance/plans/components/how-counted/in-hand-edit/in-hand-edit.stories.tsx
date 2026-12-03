import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST } from '../../plans.fixtures'
import { InHandEdit } from './in-hand-edit'

const meta = {
  title: 'Domains/Finance/Plans/InHandEdit',
  component: InHandEdit,
  args: { f: FORECAST, ctx: CONTEXT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof InHandEdit>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
export const WithMoney: Story = {
  args: {
    ctx: {
      ...CONTEXT,
      settings: {
        ...CONTEXT.settings,
        inHand: [{ currency: 'UAH', amount: 12_000 }],
        inHandMonth: CONTEXT.month,
        inHandAt: CONTEXT.now
      }
    }
  }
}
