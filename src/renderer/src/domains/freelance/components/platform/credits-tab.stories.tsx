import type { Meta, StoryObj } from '@storybook/react-vite'
import { CreditsTab } from './credits-tab'
import { CREDITS_SUMMARY, CREDIT_TXS, PLATFORM } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const ARG = { platformId: 'pl1' }

const meta = {
  title: 'Domains/Freelance/Platform/CreditsTab',
  component: CreditsTab,
  args: { platform: PLATFORM }
} satisfies Meta<typeof CreditsTab>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
export const WithHistory: Story = {
  decorators: [
    seeded([
      [['credits', 'summary', ARG], CREDITS_SUMMARY],
      [['credits', 'list', ARG], CREDIT_TXS]
    ])
  ]
}
export const NoCreditsName: Story = {
  args: { platform: { ...PLATFORM, creditsName: '', creditPrice: 0 } },
  decorators: [
    seeded([
      [['credits', 'summary', ARG], CREDITS_SUMMARY],
      [['credits', 'list', ARG], []]
    ])
  ]
}
