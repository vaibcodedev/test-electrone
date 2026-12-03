import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Section } from './section'

const meta = {
  title: 'Common/Record/Section',
  component: Section,
  args: {
    title: 'Проєкти',
    children: <p className="text-body text-muted-foreground">Вміст секції.</p>
  },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Section>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const WithHintAndAction: Story = {
  args: {
    hint: '2 у роботі, 1 завершений',
    action: (
      <Button variant="lime" size="sm">
        <Plus /> Проєкт
      </Button>
    )
  }
}
