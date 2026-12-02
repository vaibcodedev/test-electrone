import type { Meta, StoryObj } from '@storybook/react-vite'
import { CommandItem } from '@/components/ui/command'
import { PaletteFrame } from '../palette-frame'
import { PaletteRecordRow } from './palette-record-row'

const meta = {
  title: 'Domains/Search/PaletteRecordRow',
  component: PaletteRecordRow,
  args: {
    record: { type: 'note', id: 'n1', title: 'Нотатки з роботи' },
    onOpen: () => undefined,
    children: <CommandItem value="n1">Нотатки з роботи (правий клік — меню запису)</CommandItem>
  },
  render: (args) => (
    <PaletteFrame>
      <PaletteRecordRow {...args} />
    </PaletteFrame>
  )
} satisfies Meta<typeof PaletteRecordRow>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
