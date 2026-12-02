import type { Meta, StoryObj } from '@storybook/react-vite'
import { Card } from '@/components/ui/card'
import { ExampleGrid } from './example-grid'

const meta = {
  title: 'Domains/English/ExampleGrid',
  component: ExampleGrid,
  args: {
    wide: true,
    children: [
      <Card key="en" className="p-4">
        We will do a staged rollout next week.
      </Card>,
      <Card key="uk" className="p-4">
        Наступного тижня робитимемо поетапну викатку.
      </Card>
    ]
  }
} satisfies Meta<typeof ExampleGrid>

export default meta
type Story = StoryObj<typeof meta>

export const Wide: Story = {}
export const Narrow: Story = { args: { wide: false } }
