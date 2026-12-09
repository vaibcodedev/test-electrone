import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LogSearch } from './'

const meta = {
  title: 'Domains/Dev/Project/LogSearch',
  component: LogSearch,
  args: {
    query: 'error',
    onQueryChange: () => undefined,
    count: 12,
    active: 2,
    capped: false,
    onNext: () => undefined,
    onPrev: () => undefined,
    onClose: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="relative h-16 w-xl rounded-xl bg-(--code-bg)">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LogSearch>

export default meta
type Story = StoryObj<typeof meta>

export const Found: Story = {}
export const Nothing: Story = { args: { count: 0, active: -1 } }
export const Empty: Story = { args: { query: '', count: 0, active: -1 } }
