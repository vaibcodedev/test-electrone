import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { USAGE } from '../settings.fixtures'
import { partsOf } from '../model/storage'
import { UsageBar } from './usage-bar'

const meta = {
  title: 'Domains/Settings/UsageBar',
  component: UsageBar,
  args: { parts: partsOf(USAGE), total: USAGE.total },
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof UsageBar>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const OneBigPart: Story = {
  args: { parts: partsOf({ ...USAGE, files: { bytes: 900_000_000, count: 900 } }) }
}
