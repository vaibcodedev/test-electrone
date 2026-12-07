import type { Meta, StoryObj } from '@storybook/react-vite'
import { CreditsLedger } from './'
import { CREDIT_TXS, PLATFORM } from '../../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Platform/CreditsLedger',
  component: CreditsLedger,
  args: { platform: PLATFORM, txs: CREDIT_TXS }
} satisfies Meta<typeof CreditsLedger>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
/** A narrow card: the comment goes under the date. */
export const Narrow: Story = {
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
}
