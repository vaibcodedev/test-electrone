import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FIX, FIX_EMPTY } from '../fixes.fixtures'
import { FixDetail } from './fix-detail'

const meta = {
  title: 'Domains/Fixes/FixDetail',
  component: FixDetail,
  args: { fix: FIX, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-160 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FixDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Resolved: Story = {}
export const NearlyEmpty: Story = { args: { fix: FIX_EMPTY } }
