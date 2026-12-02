import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CaseDetail } from './case-detail'
import { CASE, CASE_BARE } from '../freelance.fixtures'
import { seed } from '../freelance.decorators'

const meta = {
  title: 'Domains/Freelance/Portfolio/CaseDetail',
  component: CaseDetail,
  args: { c: CASE, onClose: () => undefined },
  decorators: [
    seed([]),
    (Story): ReactElement => (
      <div className="h-[640px] w-[760px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CaseDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
export const NearlyEmpty: Story = { args: { c: CASE_BARE } }
