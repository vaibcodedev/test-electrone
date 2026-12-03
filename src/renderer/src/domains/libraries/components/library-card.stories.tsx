import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { bindMenu } from '@/components/common/record-menu'
import { RecordCardSkeleton } from '@/components/common/record/record-card'
import { LIBRARY, LIBRARY_DROPPED, LIBRARY_EMPTY, LIBRARY_LONG } from '../libraries.fixtures'
import { libraryMenu } from '../model/menu'
import { LibraryCard } from './library-card'

const open = (): void => undefined
const menu = bindMenu(libraryMenu, LIBRARY, { onOpen: open })

const meta = {
  title: 'Domains/Libraries/LibraryCard',
  component: LibraryCard,
  args: { lib: LIBRARY, active: false, compact: false, onOpen: open, menu },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LibraryCard>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const Active: Story = { args: { active: true } }
export const NearlyEmpty: Story = { args: { lib: LIBRARY_EMPTY } }
export const LongText: Story = { args: { lib: LIBRARY_LONG } }
export const LongTextActive: Story = { args: { lib: LIBRARY_LONG, active: true } }
export const Dropped: Story = { args: { lib: LIBRARY_DROPPED } }
/** With a record open the grid turns into one-line rows. */
export const Compact: Story = { args: { compact: true } }
export const CompactActive: Story = { args: { compact: true, active: true } }
export const CompactLongText: Story = { args: { compact: true, lib: LIBRARY_LONG } }
/** While the list loads (VirtualGrid draws the same skeleton). */
export const Skeleton: Story = {
  render: (): ReactElement => <RecordCardSkeleton density="compact" className="h-50" />
}
