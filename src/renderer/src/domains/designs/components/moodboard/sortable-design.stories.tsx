import type { ReactElement } from 'react'
import { DndContext } from '@dnd-kit/core'
import { SortableContext } from '@dnd-kit/sortable'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DESIGN, DESIGN_BARE, DESIGN_VIDEO } from '../designs.fixtures'
import { SortableDesign } from './sortable-design'

const meta = {
  title: 'Domains/Designs/SortableDesign',
  component: SortableDesign,
  args: {
    design: DESIGN,
    board: { id: 'm1', title: 'Інтернет-магазини' },
    onRemove: () => undefined,
    onOpen: () => undefined
  },
  decorators: [
    (Story, { args }): ReactElement => (
      <DndContext>
        <SortableContext items={[args.design.id]}>
          <div className="w-64">
            <Story />
          </div>
        </SortableContext>
      </DndContext>
    )
  ]
} satisfies Meta<typeof SortableDesign>

export default meta
type Story = StoryObj<typeof meta>

export const Image: Story = {}
export const Video: Story = { args: { design: DESIGN_VIDEO } }
export const Untitled: Story = { args: { design: DESIGN_BARE } }
