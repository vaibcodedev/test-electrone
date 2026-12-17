import type { Meta, StoryObj } from '@storybook/react-vite'
import { ExpandButton } from './'

const meta = {
  title: 'Common/Record/ExpandButton',
  component: ExpandButton,
  args: { expanded: false, onToggle: () => undefined }
} satisfies Meta<typeof ExpandButton>

export default meta
type Story = StoryObj<typeof meta>

export const BesideList: Story = {}
/** Over the whole page: pressed again (or Esc) it goes back beside the list. */
export const Expanded: Story = { args: { expanded: true } }
