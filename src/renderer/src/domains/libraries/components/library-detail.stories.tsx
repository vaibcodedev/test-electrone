import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LIBRARY, LIBRARY_EMPTY } from '../libraries.fixtures'
import { LibraryDetail } from './library-detail'

const meta = {
  title: 'Domains/Libraries/LibraryDetail',
  component: LibraryDetail,
  args: { lib: LIBRARY, onClose: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-140 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LibraryDetail>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const NearlyEmpty: Story = { args: { lib: LIBRARY_EMPTY } }
