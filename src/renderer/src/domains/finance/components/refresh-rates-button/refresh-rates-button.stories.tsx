import type { Meta, StoryObj } from '@storybook/react-vite'
import { RefreshRatesButton } from './'

const meta = {
  title: 'Domains/Finance/RefreshRatesButton',
  component: RefreshRatesButton
} satisfies Meta<typeof RefreshRatesButton>

export default meta
type Story = StoryObj<typeof meta>

export const Ready: Story = {}
/** Switched off: the reason on hover, no request. */
export const SwitchedOff: Story = {
  args: { disabledReason: 'Спершу увімкніть «Підтягувати курси автоматично»' }
}
