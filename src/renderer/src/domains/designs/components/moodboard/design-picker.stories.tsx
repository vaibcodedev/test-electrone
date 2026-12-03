import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { seeded } from '@/lib/storybook/seed'
import { DESIGNS } from '../designs.fixtures'
import { DesignPicker } from './design-picker'

function Stateful({ inBoard }: { inBoard: string[] }): ReactElement {
  const [selected, setSelected] = useState<Set<string>>(new Set(['d3']))
  return (
    <div className="flex h-110 w-200 flex-col">
      <DesignPicker inBoard={new Set(inBoard)} selected={selected} onSelectedChange={setSelected} />
    </div>
  )
}

const meta = {
  title: 'Domains/Designs/DesignPicker',
  component: Stateful,
  args: { inBoard: ['d1'] },
  decorators: [
    seeded([[['designs', 'list', 'infinite', {}, 60], { pages: [DESIGNS], pageParams: [0] }]])
  ]
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const WithSelection: Story = {}
export const AllInBoard: Story = { args: { inBoard: DESIGNS.map((d) => d.id) } }
