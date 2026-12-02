import type { ReactElement } from 'react'
import { ArrowRight } from 'lucide-react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { CardState } from './card-state'

const meta = {
  title: 'Domains/Finance/CardState',
  component: CardState,
  args: {
    text: 'Регулярних платежів поки немає',
    action: <Button variant="soft">Додати платіж</Button>
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CardState>

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}
export const Done: Story = { args: { text: 'Усе оплачено', done: true, action: undefined } }
export const JumpAction: Story = { args: { icon: ArrowRight } }
export const WithIllustration: Story = { args: { illustration: 'money' } }
