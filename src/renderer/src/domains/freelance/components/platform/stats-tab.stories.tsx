import { startOfDay, subDays } from 'date-fns'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { StatsTab } from './stats-tab'
import { PLATFORM, STATS } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const FROM = startOfDay(subDays(new Date(), 90)).getTime()
const KEY = ['freelance', 'stats', { platformId: 'pl1', from: FROM }] as const

const meta = {
  title: 'Domains/Freelance/Platform/StatsTab',
  component: StatsTab,
  args: { platform: PLATFORM }
} satisfies Meta<typeof StatsTab>

export default meta
type Story = StoryObj<typeof meta>

export const Loading: Story = {}
export const WithData: Story = { decorators: [seeded([[KEY, STATS]])] }
export const NoProposals: Story = {
  decorators: [
    seeded([
      [
        KEY,
        {
          ...STATS,
          totals: { ...STATS.totals, sent: 0, replied: 0, interview: 0, hired: 0 },
          byNiche: [],
          byTemplate: [],
          weekly: [],
          avgReplyHours: null
        }
      ]
    ])
  ]
}
