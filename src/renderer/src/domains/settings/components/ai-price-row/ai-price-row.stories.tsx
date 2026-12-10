import type { Meta, StoryObj } from '@storybook/react-vite'
import { AI_STATUS_PAID } from '../../settings.fixtures'
import { AiPriceRow } from './'

const meta = {
  title: 'Domains/Settings/AiPriceRow',
  component: AiPriceRow,
  args: { price: AI_STATUS_PAID.price, onChange: () => undefined }
} satisfies Meta<typeof AiPriceRow>

export default meta
type Story = StoryObj<typeof meta>

/** Claude Haiku 5.5: the typical price from Anthropic's page. */
export const Typical: Story = {}
/** The person's own price, «Типова» brings the typical one back. */
export const Custom: Story = {
  args: {
    price: { ...AI_STATUS_PAID.price, input: 0.2, output: 1, custom: { input: 0.2, output: 1 } }
  }
}
/** A model Vault doesn't know: empty fields, nothing counted. */
export const Unknown: Story = {
  args: { price: { input: null, output: null, custom: null, typical: null, free: false } }
}
