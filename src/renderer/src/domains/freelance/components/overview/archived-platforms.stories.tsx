import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArchivedPlatforms } from './archived-platforms'

const meta = {
  title: 'Domains/Freelance/Overview/ArchivedPlatforms',
  component: ArchivedPlatforms,
  args: {
    platforms: [
      { id: 'a1', name: 'Fiverr', color: '#1dbf73' },
      { id: 'a2', name: 'Старий майданчик без кольору', color: null }
    ],
    onOpen: () => undefined,
    onRestore: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="grid max-w-xl grid-cols-12">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ArchivedPlatforms>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Single: Story = {
  args: { platforms: [{ id: 'a1', name: 'Fiverr', color: '#1dbf73' }] }
}
