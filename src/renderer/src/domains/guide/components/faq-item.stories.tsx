import type { Meta, StoryObj } from '@storybook/react-vite'
import { FAQ_ITEM, FAQ_LONG } from '../guide.fixtures'
import { FaqItem } from './faq-item'

const meta = {
  title: 'Domains/Guide/FaqItem',
  component: FaqItem,
  args: { faq: FAQ_ITEM, open: false, onOpenChange: () => undefined }
} satisfies Meta<typeof FaqItem>

export default meta
type Story = StoryObj<typeof meta>

export const Closed: Story = {}
export const Open: Story = { args: { open: true } }
export const LongOpen: Story = { args: { faq: FAQ_LONG, open: true } }
