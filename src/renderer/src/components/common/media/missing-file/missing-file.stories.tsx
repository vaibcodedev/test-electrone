import type { Meta, StoryObj } from '@storybook/react-vite'
import { MissingFile } from './missing-file'

const meta = {
  title: 'Common/Media/MissingFile',
  component: MissingFile,
  decorators: [(Story) => <div className="w-80 rounded-xl overflow-clip">{Story()}</div>]
} satisfies Meta<typeof MissingFile>
export default meta
type Story = StoryObj<typeof meta>

/** In a record: the icon and the sentence. */
export const Default: Story = {}
/** In a tile: the icon only. */
export const IconOnly: Story = { args: { label: false } }
