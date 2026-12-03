import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import type { Tag } from '@shared/domain/common'
import { TagList } from './tag-list'

const TAGS: Tag[] = [
  { id: 't1', name: 'Фронтенд', color: PALETTE[0], createdAt: 1 },
  { id: 't2', name: 'Дизайн', color: PALETTE[3], createdAt: 2 },
  {
    id: 't3',
    name: 'Дуже довга назва мітки для перевірки обрізання',
    color: PALETTE[5],
    createdAt: 3
  },
  { id: 't4', name: 'Без кольору', color: null, createdAt: 4 }
]

const meta = {
  title: 'Common/Record/TagList',
  component: TagList,
  args: { tags: TAGS }
} satisfies Meta<typeof TagList>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
/** More than `max` tags: the rest is summarised by a «+N» chip. */
export const Limited: Story = { args: { max: 2 } }
export const Single: Story = { args: { tags: TAGS.slice(0, 1) } }
export const Empty: Story = { args: { tags: [] } }
