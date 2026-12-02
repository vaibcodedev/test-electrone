import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { COLORS } from './designs.fixtures'
import { PaletteStrip } from './palette-strip'

const meta = {
  title: 'Domains/Designs/PaletteStrip',
  component: PaletteStrip,
  args: { colors: COLORS },
  decorators: [
    (Story): ReactElement => (
      <div className="w-64">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PaletteStrip>

export default meta
type Story = StoryObj<typeof meta>

export const Full: Story = {}
export const ThreeColors: Story = { args: { colors: COLORS.slice(0, 3) } }
export const Limited: Story = { args: { max: 4 } }
/** No palette: an empty slot of the same height keeps tiles level. */
export const Empty: Story = { args: { colors: [] } }
