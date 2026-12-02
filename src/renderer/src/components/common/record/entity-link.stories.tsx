import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Badge } from '@/components/ui/badge'
import { EntityRow } from './entity-link'

const meta = {
  title: 'Common/Record/EntityRow',
  component: EntityRow,
  args: {
    item: { type: 'board', id: 'b1', title: 'Редизайн сайту', subtitle: '3 колонки' },
    menu: false
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EntityRow>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const TypesAndLongTitle: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-col">
      <EntityRow {...args} item={{ type: 'idea', id: 'i1', title: 'Ідея про темну тему' }} />
      <EntityRow
        {...args}
        item={{ type: 'snippet', id: 's1', title: 'useDebounce', subtitle: 'TypeScript' }}
      />
      <EntityRow
        {...args}
        item={{
          type: 'note',
          id: 'n1',
          title: 'Дуже довга назва нотатки, яка не вміщується в один рядок списку',
          subtitle: 'Оновлено вчора'
        }}
      />
    </div>
  )
}
export const WithTrailing: Story = {
  args: { trailing: <Badge variant="soft">Нове</Badge> }
}
/** With the record menu (right click or «⋯»). */
export const WithMenu: Story = { args: { menu: {} } }
