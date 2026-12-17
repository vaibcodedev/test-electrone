import type { Meta, StoryObj } from '@storybook/react-vite'
import { PropChip } from './'

const meta = {
  title: 'Common/Record/PropChip',
  component: PropChip,
  args: {
    label: 'Де',
    value: 'Electron, Tailwind',
    onSave: () => undefined,
    placeholder: 'Electron'
  }
} satisfies Meta<typeof PropChip>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
/** Empty: «+ Де». */
export const Empty: Story = { args: { value: '' } }
export const Long: Story = {
  args: { value: 'Electron 44, Chromium 152, Tailwind v4, shadcn, CodeMirror 6, iOS Safari 18' }
}
