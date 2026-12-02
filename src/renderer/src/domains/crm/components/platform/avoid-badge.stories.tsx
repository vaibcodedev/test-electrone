import type { Meta, StoryObj } from '@storybook/react-vite'
import { AvoidBadge } from './avoid-badge'

const meta = {
  title: 'Domains/Crm/Platform/AvoidBadge',
  component: AvoidBadge
} satisfies Meta<typeof AvoidBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Link: Story = {}
export const Plain: Story = { args: { link: false } }
export const CustomLabel: Story = { args: { label: 'У стоп-листі', link: false } }
