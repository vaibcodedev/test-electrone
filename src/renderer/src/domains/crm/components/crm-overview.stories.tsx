import type { Meta, StoryObj } from '@storybook/react-vite'
import { CrmOverview } from './crm-overview'
import { OVERVIEW } from './crm-work.fixtures'
import { seeded } from '@/lib/storybook/seed'

const meta = {
  title: 'Domains/Crm/CrmOverview',
  component: CrmOverview
} satisfies Meta<typeof CrmOverview>

export default meta
type Story = StoryObj<typeof meta>

export const Loading: Story = {}
export const WithData: Story = { decorators: [seeded([[['projects', 'overview'], OVERVIEW]])] }
export const Empty: Story = {
  decorators: [
    seeded([
      [
        ['projects', 'overview'],
        {
          ...OVERVIEW,
          monthMinutes: 0,
          weekMinutes: 0,
          paidThisMonth: {},
          outstanding: {},
          activeProjects: 0,
          totalProjects: 0,
          overduePayments: 0
        }
      ]
    ])
  ]
}
