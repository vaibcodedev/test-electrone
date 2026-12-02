import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox } from 'lucide-react'
import { EmptyState } from '../../feedback/empty-state'
import { ListItem } from '../list-item'
import { VirtualList } from './virtual-list'

interface Row {
  id: string
  title: string
}

const ROWS: Row[] = Array.from({ length: 60 }, (_, i) => ({
  id: `r${i}`,
  title: `Запис номер ${i + 1}`
}))

const meta = {
  title: 'Common/Data/VirtualList',
  component: VirtualList<Row>,
  args: {
    items: ROWS,
    getKey: (r) => r.id,
    renderItem: (r): ReactElement => (
      <ListItem onClick={() => undefined}>
        <div className="text-body font-medium">{r.title}</div>
        <div className="text-caption text-muted-foreground">Підпис запису</div>
      </ListItem>
    ),
    empty: <EmptyState icon={Inbox} title="Записів поки немає" hint="Додайте перший запис." />
  },
  // The list owns its scroll container: it needs a bounded height.
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-96 w-96 flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof VirtualList<Row>>

export default meta
type Story = StoryObj<typeof meta>

/** 60 rows: scroll to the end for the «Це всі 60 записів» note. */
export const Default: Story = {}

export const ActiveRow: Story = { args: { activeKey: 'r30' } }

/** First page loading: skeleton rows of the real size (after a short delay). */
export const Loading: Story = { args: { items: [], loading: true } }

/** More pages remain: the last row shows «Завантажую ще…» and calls `onLoadMore`. */
export const LoadingMore: Story = {
  args: { items: ROWS.slice(0, 8), hasMore: true, loadingMore: true }
}

export const Empty: Story = { args: { items: [] } }

/** A failed request is not an empty list: an error with «Повторити». */
export const Failed: Story = { args: { items: [], error: true, onRetry: () => undefined } }
