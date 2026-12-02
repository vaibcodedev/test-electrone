import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIVING_ROWS } from '../finance.fixtures'
import { OtherCurrencies } from './other-currencies'

const meta = {
  title: 'Domains/Finance/OtherCurrencies',
  component: OtherCurrencies,
  args: { row: LIVING_ROWS[0] }
} satisfies Meta<typeof OtherCurrencies>

export default meta
type Story = StoryObj<typeof meta>

/** The same category spent in a currency without a limit of its own. */
export const WithOther: Story = {}
/** Nothing in other currencies: renders nothing. */
export const None: Story = { args: { row: LIVING_ROWS[1] } }
