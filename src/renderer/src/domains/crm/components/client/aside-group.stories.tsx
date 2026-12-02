import type { Meta, StoryObj } from '@storybook/react-vite'
import { AsideGroup } from './aside-group'

const meta = {
  title: 'Domains/Crm/Client/AsideGroup',
  component: AsideGroup,
  args: {
    title: 'Контакти',
    children: <p className="text-body">olena@example.com</p>
  }
} satisfies Meta<typeof AsideGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
