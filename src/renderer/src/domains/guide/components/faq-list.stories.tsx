import type { Meta, StoryObj } from '@storybook/react-vite'
import { FaqList } from './faq-list'

const meta = {
  title: 'Domains/Guide/FaqList',
  component: FaqList,
  args: { openIds: new Set<string>(), setOpen: () => undefined }
} satisfies Meta<typeof FaqList>

export default meta
type Story = StoryObj<typeof meta>

/** The real FAQ of the guide, all closed. */
export const Default: Story = {}
