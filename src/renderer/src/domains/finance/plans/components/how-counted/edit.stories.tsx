import type { ReactElement } from 'react'
import { Link2 } from 'lucide-react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { Edit } from './edit'

const meta = {
  title: 'Domains/Finance/Plans/CountedEdit',
  component: Edit,
  args: {
    label: 'Змінити запас',
    children: <p className="text-body">Поля для зміни припущення.</p>
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-56 justify-end">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Edit>

export default meta
type Story = StoryObj<typeof meta>

/** The pencil button; click it to open the popover. */
export const Pencil: Story = {}
export const CustomTrigger: Story = {
  args: {
    trigger: (
      <Button variant="link" size="sm">
        <Link2 /> вказати
      </Button>
    )
  }
}
