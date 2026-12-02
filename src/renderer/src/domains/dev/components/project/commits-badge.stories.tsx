import type { Meta, StoryObj } from '@storybook/react-vite'
import { CommitsBadge } from './commits-badge'

const meta = {
  title: 'Domains/Dev/Project/CommitsBadge',
  component: CommitsBadge,
  args: { arrow: '↑', n: 2, what: 'не відправлено' }
} satisfies Meta<typeof CommitsBadge>

export default meta
type Story = StoryObj<typeof meta>

export const Ahead: Story = {}
export const Behind: Story = { args: { arrow: '↓', n: 5, what: 'на сервері' } }
export const One: Story = { args: { n: 1 } }
