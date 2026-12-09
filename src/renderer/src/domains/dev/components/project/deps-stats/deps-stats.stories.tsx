import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DEPS, DEPS_PARTIAL } from '../../../hub.fixtures'
import { DepsStats } from './'

const meta = {
  title: 'Domains/Dev/Project/DepsStats',
  component: DepsStats,
  args: { report: DEPS },
  decorators: [
    (Story): ReactElement => (
      <div className="w-138">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DepsStats>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** Outdated only: the vulnerability figures stay quiet zeros. */
export const OutdatedOnly: Story = {
  args: {
    report: {
      ...DEPS,
      vulnerabilities: { critical: 0, high: 0, moderate: 0, low: 0, info: 0, total: 0 }
    }
  }
}
/** npm audit did not answer: «невідомо» instead of a zero. */
export const AuditUnknown: Story = { args: { report: DEPS_PARTIAL } }
/** A narrow row (under 24rem): one low line per tile. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
}
