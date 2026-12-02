import type { Meta, StoryObj } from '@storybook/react-vite'
import { Suggest } from './suggest'

const meta = {
  title: 'Domains/Finance/Plans/Suggest',
  component: Suggest,
  args: {
    text: 'За півроку на розваги йшло в середньому 5 200 ₴.',
    action: 'Поставити ліміт',
    onClick: () => undefined
  }
} satisfies Meta<typeof Suggest>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
