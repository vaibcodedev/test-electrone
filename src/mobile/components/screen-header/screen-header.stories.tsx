import type { Meta, StoryObj } from '@storybook/react-vite'
import { ScreenHeader } from './screen-header'

const meta = {
  title: 'Mobile/ScreenHeader',
  component: ScreenHeader,
  args: { title: 'Нотатки', back: '#/' }
} satisfies Meta<typeof ScreenHeader>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
