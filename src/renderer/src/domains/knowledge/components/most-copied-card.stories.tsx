import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { COPIED, FAILED, LOADED, LOADING } from '../knowledge.fixtures'
import { MostCopiedCard } from './most-copied-card'

const meta = {
  title: 'Domains/Knowledge/MostCopiedCard',
  component: MostCopiedCard,
  args: { items: COPIED, query: LOADED, onCopy: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MostCopiedCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { items: [] } }
export const Loading: Story = { args: { items: [], query: LOADING } }
export const LoadFailed: Story = { args: { items: [], query: FAILED } }
