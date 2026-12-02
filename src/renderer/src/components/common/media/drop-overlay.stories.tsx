import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ImagePlus } from 'lucide-react'
import { DropOverlay } from './drop-overlay'

const meta = {
  title: 'Common/Media/DropOverlay',
  component: DropOverlay,
  args: { show: true, label: 'Відпустіть, щоб додати зображення', icon: ImagePlus },
  // The overlay is absolute inside a `relative` drop target.
  decorators: [
    (Story): ReactElement => (
      <div className="relative h-64 w-[32rem] rounded-3xl bg-surface p-6 text-body">
        Область, куди перетягують файли
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DropOverlay>

export default meta
type Story = StoryObj<typeof meta>

export const Shown: Story = {}

/** `show: false`: nothing is drawn. */
export const Hidden: Story = { args: { show: false } }
