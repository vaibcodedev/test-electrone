import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RedFlagDetail } from './'
import { RED_FLAG } from '../../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Freelance/RedFlags/RedFlagDetail',
  component: RedFlagDetail,
  args: { flag: RED_FLAG, onClose: () => undefined },
  decorators: [
    seeded([]),
    (Story): ReactElement => (
      <div className="h-[640px] w-[640px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof RedFlagDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
export const Empty: Story = {
  args: { flag: { ...RED_FLAG, id: 'rf2', signs: '', action: '', tags: [], severity: 1 } }
}
