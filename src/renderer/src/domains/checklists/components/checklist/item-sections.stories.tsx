import type { ComponentProps, ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { groupBySection } from '../../model/checklist'
import { ITEMS } from '../checklists.fixtures'
import { ItemSections } from './item-sections'

const order = (items: typeof ITEMS): ComponentProps<typeof ItemSections>['order'] => ({
  items,
  groups: groupBySection(items),
  sensors: [],
  onDragEnd: () => undefined
})

const meta = {
  title: 'Domains/Checklists/ItemSections',
  component: ItemSections,
  args: { checklistId: 'r1', order: order(ITEMS), isRun: true },
  decorators: [
    (Story): ReactElement => (
      <div className="w-140">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ItemSections>

export default meta
type Story = StoryObj<typeof meta>

export const Run: Story = {}
export const Template: Story = { args: { isRun: false } }
export const OneSection: Story = { args: { order: order(ITEMS.slice(0, 3)) } }
