import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ThemePicker } from './'

const meta = {
  title: 'Domains/Settings/ThemePicker',
  component: ThemePicker,
  args: { value: 'system', onChange: () => undefined }
} satisfies Meta<typeof ThemePicker>

export default meta
type Story = StoryObj<typeof meta>

export const System: Story = {}
export const Light: Story = { args: { value: 'light' } }
export const Dark: Story = { args: { value: 'dark' } }
/** The settings column of a 960px window with the AI chat open: the cards stack. */
export const Narrow: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
}
