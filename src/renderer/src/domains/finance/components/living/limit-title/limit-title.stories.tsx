import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIVING_ROWS } from '../../finance.fixtures'
import { LimitTitle } from './'

const meta = {
  title: 'Domains/Finance/LimitTitle',
  component: LimitTitle,
  args: { row: LIVING_ROWS[0] }
} satisfies Meta<typeof LimitTitle>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const UsdLimit: Story = { args: { row: LIVING_ROWS[2] } }
/** A big overrun is shortened in the badge («+100 млн …»), the exact sum is in the tooltip. */
export const HugeOverrun: Story = {
  args: { row: { ...LIVING_ROWS[0], spent: LIVING_ROWS[0].limit + 99_993_239 } }
}
