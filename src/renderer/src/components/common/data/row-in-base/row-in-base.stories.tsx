import type { Meta, StoryObj } from '@storybook/react-vite'
import { RowInBase } from './'

const meta = {
  title: 'Common/Data/RowInBase',
  component: RowInBase,
  args: {
    currency: 'USD',
    row: { base: 'UAH', amount: 207.5, rate: 41.5, day: '2026-12-12' }
  }
} satisfies Meta<typeof RowInBase>

export default meta
type Story = StoryObj<typeof meta>

/** A record in dollars: its hryvnias at the rate of its day. */
export const Rated: Story = {}

/** The rate of its day is not known yet. */
export const RateComing: Story = {
  args: { row: { base: 'UAH', amount: null, rate: null, day: '2026-12-12' } }
}
