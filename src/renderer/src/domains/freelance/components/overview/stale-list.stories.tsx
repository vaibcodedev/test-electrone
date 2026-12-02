import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StaleList } from './stale-list'
import { NOW, PROPOSAL, PROPOSAL_STATUSES_SAMPLE } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Overview/StaleList',
  component: StaleList,
  args: {
    items: PROPOSAL_STATUSES_SAMPLE.slice(1, 4),
    platformName: (id: string | null): string | undefined => (id ? 'Upwork' : undefined),
    now: NOW,
    onOpen: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StaleList>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Single: Story = { args: { items: [PROPOSAL] } }
export const LongTitle: Story = {
  args: {
    items: [{ ...PROPOSAL, jobTitle: 'Дуже довга назва вакансії '.repeat(6) }]
  }
}
