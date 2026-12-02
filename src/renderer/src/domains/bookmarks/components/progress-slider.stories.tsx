import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ProgressSlider } from './progress-slider'

const meta = {
  title: 'Domains/Bookmarks/ProgressSlider',
  component: ProgressSlider,
  args: { value: 40, onSave: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ProgressSlider>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Zero: Story = { args: { value: 0 } }
export const Full: Story = { args: { value: 100 } }
