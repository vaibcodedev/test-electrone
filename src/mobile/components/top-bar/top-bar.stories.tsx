import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { TopBar } from './top-bar'

const meta = {
  title: 'Mobile/TopBar',
  component: TopBar,
  args: { back: { href: '#/', label: 'Розділи' } }
} satisfies Meta<typeof TopBar>

export default meta
type Story = StoryObj<typeof meta>

export const Back: Story = {}

export const WithAction: Story = {
  args: {
    children: (
      <Button variant="soft" size="lg">
        Дія
      </Button>
    )
  }
}
