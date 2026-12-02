import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { FAILED, LOADED } from '../knowledge.fixtures'
import { WantLibrariesCard } from './want-libraries-card'

const meta = {
  title: 'Domains/Knowledge/WantLibrariesCard',
  component: WantLibrariesCard,
  args: {
    libraries: [
      { id: 'l1', name: 'zustand' },
      { id: 'l2', name: '@tanstack/react-virtual' },
      { id: 'l3', name: 'motion' }
    ],
    query: LOADED
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof WantLibrariesCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Empty: Story = { args: { libraries: [] } }
export const LoadFailed: Story = { args: { libraries: [], query: FAILED } }
