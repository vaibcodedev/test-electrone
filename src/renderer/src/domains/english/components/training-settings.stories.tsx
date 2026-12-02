import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TrainingSettings } from './training-settings'

const meta = {
  title: 'Domains/English/TrainingSettings',
  component: TrainingSettings,
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-110 justify-end pr-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TrainingSettings>

export default meta
type Story = StoryObj<typeof meta>

/** The gear in the page header; click it to open the popover. */
export const Default: Story = {}
