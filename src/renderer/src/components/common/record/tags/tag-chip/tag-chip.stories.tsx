import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import { TagChip } from './tag-chip'

const meta = {
  title: 'Common/Record/TagChip',
  component: TagChip,
  args: { tag: { name: 'Фронтенд', color: PALETTE[0] } }
} satisfies Meta<typeof TagChip>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
export const Removable: Story = { args: { onRemove: () => undefined } }
export const Clickable: Story = { args: { onClick: () => undefined } }
export const Colors: Story = {
  render: (args): ReactElement => (
    <div className="flex flex-wrap gap-1.5">
      {PALETTE.slice(0, 6).map((c, i) => (
        <TagChip key={c} {...args} tag={{ name: `Мітка ${i + 1}`, color: c }} />
      ))}
      <TagChip {...args} tag={{ name: 'Без кольору', color: null }} />
    </div>
  )
}
export const LongName: Story = {
  args: {
    tag: { name: 'Дуже довга назва мітки, що не поміщується', color: PALETTE[2] },
    className: 'max-w-48'
  }
}
