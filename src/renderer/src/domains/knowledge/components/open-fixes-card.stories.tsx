import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DAY, T0 } from '@/lib/storybook/seed-queries'
import { FAILED, LOADED } from '../knowledge.fixtures'
import { OpenFixesCard } from './open-fixes-card'

const meta = {
  title: 'Domains/Knowledge/OpenFixesCard',
  component: OpenFixesCard,
  args: {
    fixes: [
      {
        id: 'f1',
        title: 'Порожнє вікно після збірки',
        context: 'electron-vite',
        updatedAt: T0 - DAY
      },
      { id: 'f2', title: 'Гонка під час автозбереження', context: '', updatedAt: T0 - 4 * DAY }
    ],
    openCount: 2,
    allResolved: false,
    query: LOADED
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof OpenFixesCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const MoreThanShown: Story = { args: { openCount: 14 } }
export const AllResolved: Story = { args: { fixes: [], openCount: 0, allResolved: true } }
export const Empty: Story = { args: { fixes: [], openCount: 0 } }
export const LoadFailed: Story = { args: { fixes: [], openCount: 0, query: FAILED } }
