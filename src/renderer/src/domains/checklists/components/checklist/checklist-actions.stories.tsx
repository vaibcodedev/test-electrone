import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChecklistActions } from './checklist-actions'

const meta = {
  title: 'Domains/Checklists/ChecklistActions',
  component: ChecklistActions,
  args: {
    isRun: false,
    empty: false,
    onReset: () => undefined,
    onLaunch: () => undefined,
    getJson: () => ({ title: 'Перед деплоєм' })
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex items-center gap-2">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ChecklistActions>

export default meta
type Story = StoryObj<typeof meta>

export const Template: Story = {}
export const EmptyTemplate: Story = { args: { empty: true } }
export const Run: Story = { args: { isRun: true } }
/** A run with its timer (▶ «Таймер» before «Скинути»). */
export const RunWithTimer: Story = { args: { isRun: true, timer: { type: 'checklist', id: 'r1' } } }
