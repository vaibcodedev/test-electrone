import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '../input'
import { Label } from '../label'

const meta = { title: 'UI/Label', component: Label } satisfies Meta<typeof Label>

export default meta
type Story = StoryObj<typeof meta>

export const WithInput: Story = {
  render: (): ReactElement => (
    <div className="flex w-64 flex-col gap-2">
      <Label htmlFor="name">Назва</Label>
      <Input id="name" placeholder="Назва" />
    </div>
  )
}
