import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { EmptyState } from '../../../feedback/empty-state'
import { VirtualGrid } from './virtual-grid'

interface Tile {
  id: string
  title: string
}

const TILES: Tile[] = Array.from({ length: 40 }, (_, i) => ({
  id: `t${i}`,
  title: `Дизайн ${i + 1}`
}))

const meta = {
  title: 'Common/Data/VirtualGrid',
  component: VirtualGrid<Tile>,
  args: {
    items: TILES,
    getKey: (t) => t.id,
    rowHeight: 120,
    minColumnWidth: 200,
    renderItem: (t): ReactElement => (
      <Card className="h-28 justify-center p-4 text-body font-medium">{t.title}</Card>
    ),
    empty: <EmptyState icon={Inbox} title="Дизайнів поки немає" />
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-[28rem] flex-col">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof VirtualGrid<Tile>>

export default meta
type Story = StoryObj<typeof meta>

/** The column count follows the width (`minColumnWidth`); resize the window to see it change. */
export const Default: Story = {}

export const NarrowColumns: Story = { args: { minColumnWidth: 120 } }

/** First page loading: skeleton cards of the estimated row height. */
export const Loading: Story = { args: { items: [], loading: true } }

export const LoadingMore: Story = {
  args: { items: TILES.slice(0, 6), hasMore: true, loadingMore: true }
}

export const Empty: Story = { args: { items: [] } }

export const Failed: Story = { args: { items: [], error: true, onRetry: () => undefined } }
