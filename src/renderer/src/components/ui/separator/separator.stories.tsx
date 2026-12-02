import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Separator } from '../separator'

const meta = { title: 'UI/Separator', component: Separator } satisfies Meta<typeof Separator>

export default meta
type Story = StoryObj<typeof meta>

export const Both: Story = {
  render: (): ReactElement => (
    <div className="w-64">
      <p>Угорі</p>
      <Separator className="my-3" />
      <div className="flex h-5 items-center gap-3">
        <span>Один</span>
        <Separator orientation="vertical" />
        <span>Два</span>
      </div>
    </div>
  )
}
