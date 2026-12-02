import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Progress } from '../progress'

const meta = {
  title: 'UI/Progress',
  component: Progress,
  args: { value: 60, className: 'w-64' }
} satisfies Meta<typeof Progress>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** The design asks for a caption next to the bar: «Готово X з Y». */
export const WithCaption: Story = {
  render: (args): ReactElement => (
    <div className="flex w-64 flex-col gap-1.5">
      <Progress {...args} value={3} max={5} />
      <span className="text-caption text-muted-foreground">Готово 3 з 5</span>
    </div>
  )
}

export const Empty: Story = { args: { value: 0 } }
export const Full: Story = { args: { value: 100 } }
