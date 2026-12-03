import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CONTEXT, FORECAST } from '../../plans.fixtures'
import { InHandPopover } from './in-hand-popover'

const meta = {
  title: 'Domains/Finance/Plans/InHandPopover',
  component: InHandPopover,
  args: { f: FORECAST, ctx: CONTEXT },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-80 justify-end">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof InHandPopover>

export default meta
type Story = StoryObj<typeof meta>

/** The pencil button; click it to open the popover. */
export const Default: Story = {}
