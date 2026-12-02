import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PaletteFooter } from './palette-footer'

const meta = {
  title: 'Domains/Search/PaletteFooter',
  component: PaletteFooter,
  args: { type: null, onHelp: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-lg rounded-2xl border">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PaletteFooter>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Filtered: Story = { args: { type: 'snippet' } }
