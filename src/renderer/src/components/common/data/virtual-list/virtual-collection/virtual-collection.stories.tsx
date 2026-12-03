import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox } from 'lucide-react'
import { RecordCard } from '@/components/common/record/record-card'
import { ListItem } from '@/components/common/data/list-item'
import { EmptyState } from '../../../feedback/empty-state'
import { VirtualCollection, type CollectionSource } from './virtual-collection'

interface Note {
  id: string
  title: string
}

const NOTES: Note[] = Array.from({ length: 30 }, (_, i) => ({
  id: `n${i}`,
  title: `Нотатка ${i + 1}`
}))
const source = (
  items: Note[],
  more: Partial<CollectionSource<Note>> = {}
): CollectionSource<Note> => ({
  items,
  isLoading: false,
  isError: false,
  hasMore: false,
  loadingMore: false,
  loadMore: () => undefined,
  refetch: () => undefined,
  ...more
})

const meta = {
  title: 'Common/Data/VirtualCollection',
  component: VirtualCollection<Note>,
  args: {
    view: 'tiles',
    source: source(NOTES),
    getKey: (n) => n.id,
    tiles: {
      minColumnWidth: 240,
      rowHeight: 120,
      render: (n): ReactElement => (
        <RecordCard density="compact">
          <RecordCard.Title onOpen={() => undefined}>{n.title}</RecordCard.Title>
        </RecordCard>
      )
    },
    rows: {
      estimateSize: 48,
      render: (n): ReactElement => <ListItem onClick={() => undefined}>{n.title}</ListItem>
    },
    empty: <EmptyState icon={Inbox} title="Нотаток поки немає" />
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-[28rem] flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof VirtualCollection<Note>>

export default meta
type Story = StoryObj<typeof meta>

/** Tiles — the default; beside an open record the same records stand as the list. */
export const Tiles: Story = {}
export const List: Story = { args: { view: 'list' } }
export const Loading: Story = { args: { source: source([], { isLoading: true }) } }
export const Empty: Story = { args: { source: source([]) } }
export const Failed: Story = { args: { source: source([], { isError: true }) } }
