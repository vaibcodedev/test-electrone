import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { COLORS } from '../designs.fixtures'
import { Swatches } from './swatches'

const meta = {
  title: 'Domains/Designs/Swatches',
  component: Swatches,
  args: { colors: COLORS, state: 'idle', onRecalc: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <RecordMode mode={{ editing: true, setEditing: () => undefined }}>
        <div className="w-80">
          <Story />
        </div>
      </RecordMode>
    )
  ]
} satisfies Meta<typeof Swatches>

export default meta
type Story = StoryObj<typeof meta>

export const WithPalette: Story = {}
export const NoPalette: Story = { args: { colors: [] } }
export const Extracting: Story = { args: { colors: [], state: 'busy' } }
export const Failed: Story = { args: { colors: [], state: 'failed' } }
