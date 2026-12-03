import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CreditsRow } from './credits-row'
import { CREDITS_SUMMARY, PLATFORM } from '../freelance.fixtures'
import { seeded } from '@/lib/storybook/seed'

const KEY = ['credits', 'summary', { platformId: 'pl1' }] as const

const meta = {
  title: 'Domains/Freelance/Overview/CreditsRow',
  component: CreditsRow,
  args: { platform: PLATFORM },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CreditsRow>

export default meta
type Story = StoryObj<typeof meta>

export const Loading: Story = {}
export const Normal: Story = { decorators: [seeded([[KEY, CREDITS_SUMMARY]])] }
export const Low: Story = {
  decorators: [seeded([[KEY, { ...CREDITS_SUMMARY, balance: 4 }]])]
}
export const NeverBought: Story = {
  decorators: [
    seeded([
      [
        KEY,
        {
          ...CREDITS_SUMMARY,
          purchased: 0,
          bonus: 0,
          spent: 0,
          balance: 0,
          costPerContract: null,
          contracts: 0
        }
      ]
    ])
  ]
}
