import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Command, CommandGroup, CommandList } from '@/components/ui/command'
import { EntityOption } from './entity-options'

const meta = {
  title: 'Common/Record/EntityOption',
  component: EntityOption,
  args: {
    item: { type: 'board', id: 'b1', title: 'Редизайн сайту', subtitle: '3 колонки' },
    onSelect: () => undefined
  }
} satisfies Meta<typeof EntityOption>

export default meta
type Story = StoryObj<typeof meta>

/** The row of a picker list («Зв’язати», the «[[» menu): shown inside a Command list. */
export const InPicker: Story = {
  render: (args): ReactElement => (
    <Command className="w-80 rounded-2xl border">
      <CommandList>
        <CommandGroup heading="Записи">
          <EntityOption {...args} />
          <EntityOption
            {...args}
            item={{
              type: 'note',
              id: 'n1',
              title: 'Нотатки зустрічі',
              snippet: 'Обговорили \u0001терміни\u0002 етапу'
            }}
          />
          <EntityOption
            {...args}
            item={{ type: 'idea', id: 'i1', title: 'Нова ідея', updatedAt: Date.now() - 3_600_000 }}
          />
        </CommandGroup>
      </CommandList>
    </Command>
  )
}
