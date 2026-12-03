import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PreChecklist } from './pre-checklist'
import { PLATFORM, PLATFORM_NO_CREDITS, PROPOSAL } from '../freelance.fixtures'
import { inRecord } from '@/lib/storybook/in-record'

const meta = {
  title: 'Domains/Freelance/Proposals/PreChecklist',
  component: PreChecklist,
  args: { platform: PLATFORM, proposal: PROPOSAL, patch: () => undefined },
  decorators: [
    inRecord(true),
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PreChecklist>

export default meta
type Story = StoryObj<typeof meta>

export const PartlyDone: Story = {}
export const AllDone: Story = {
  args: { proposal: { ...PROPOSAL, checks: ['c1', 'c2', 'c3'] } }
}
export const NoneDone: Story = { args: { proposal: { ...PROPOSAL, checks: [] } } }
export const ViewMode: Story = { decorators: [inRecord(false)] }
/** The platform has no checklist: draws nothing. */
export const NoChecklist: Story = { args: { platform: PLATFORM_NO_CREDITS } }
