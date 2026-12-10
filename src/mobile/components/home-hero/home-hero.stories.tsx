import type { Meta, StoryObj } from '@storybook/react-vite'
import { HomeHero } from './home-hero'

const meta = {
  title: 'Mobile/HomeHero',
  component: HomeHero,
  args: {
    createdAt: new Date(2026, 11, 10, 18, 35).getTime(),
    records: 39,
    sections: 14,
    syncing: false,
    onRefresh: () => undefined
  }
} satisfies Meta<typeof HomeHero>

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {}

export const Syncing: Story = { args: { syncing: true } }

export const NothingYet: Story = { args: { createdAt: null } }
