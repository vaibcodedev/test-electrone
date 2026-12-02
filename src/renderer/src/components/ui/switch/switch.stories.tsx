import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Label } from '../label'
import { Switch } from '../switch'

const meta = { title: 'UI/Switch', component: Switch } satisfies Meta<typeof Switch>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

export const States: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Switch id="s-off" />
        <Label htmlFor="s-off">Вимкнено</Label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="s-on" defaultChecked />
        <Label htmlFor="s-on">Увімкнено</Label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="s-sm" size="sm" defaultChecked />
        <Label htmlFor="s-sm">Малий</Label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="s-dis" disabled />
        <Label htmlFor="s-dis">Недоступно</Label>
      </div>
    </div>
  )
}
