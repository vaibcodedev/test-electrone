import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed-queries'
import { USAGE } from '../settings.fixtures'
import { StorageSection } from './storage-section'

const meta = {
  title: 'Domains/Settings/StorageSection',
  component: StorageSection,
  decorators: [
    (Story): ReactElement => (
      <div className="w-3xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof StorageSection>

export default meta
type Story = StoryObj<typeof meta>

export const Measured: Story = { decorators: [seeded([[['storage', 'usage', null], USAGE]])] }
export const NothingToClean: Story = {
  decorators: [
    seeded([
      [
        ['storage', 'usage', null],
        {
          ...USAGE,
          cache: { bytes: 0 },
          logs: { bytes: 0, removableBytes: 0 },
          backups: { bytes: 0, count: 0, prunable: { count: 0, bytes: 0 } }
        }
      ]
    ])
  ]
}
/** Not measured yet (the mock has no sizes). */
export const Loading: Story = {}
