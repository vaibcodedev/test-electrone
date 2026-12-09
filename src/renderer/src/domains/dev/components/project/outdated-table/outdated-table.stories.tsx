import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEPS } from '../../../hub.fixtures'
import { OutdatedTable } from './'

const meta = {
  title: 'Domains/Dev/Project/OutdatedTable',
  component: OutdatedTable,
  args: { packages: DEPS.outdated ?? [] },
  decorators: [
    (Story): ReactElement => (
      <div className="w-136">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof OutdatedTable>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const LongNames: Story = {
  args: {
    packages: [
      {
        name: '@very-long-scope-name/extremely-long-package-name-for-overflow',
        current: '12.345.6789-canary.20261209',
        wanted: '12.345.6789',
        latest: '13.0.0-rc.1',
        kind: 'major'
      }
    ]
  }
}
