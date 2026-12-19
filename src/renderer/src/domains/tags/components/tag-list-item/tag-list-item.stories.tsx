import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import { ItemGroup } from '@/components/ui/item'
import { TagListItem } from './'

const meta = {
  title: 'Domains/Tags/TagListItem',
  component: TagListItem,
  args: {
    tag: { id: 't1', name: 'shopify', color: PALETTE[2], usage: 12, createdAt: 0 },
    active: false,
    onPick: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <ItemGroup className="w-72 gap-1">
        <Story />
      </ItemGroup>
    )
  ]
} satisfies Meta<typeof TagListItem>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

/** The picked tag. */
export const Active: Story = { args: { active: true } }

/** A long unbroken name ends with «…» (the full one on hover). */
export const LongName: Story = {
  args: {
    tag: {
      id: 't2',
      name: 'дуже-довга-мітка-без-пробілів-'.repeat(3),
      color: null,
      usage: 0,
      createdAt: 0
    }
  }
}
