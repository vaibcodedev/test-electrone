import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Checkbox } from '../checkbox'
import { Label } from '../label'

const meta = { title: 'UI/Checkbox', component: Checkbox } satisfies Meta<typeof Checkbox>

export default meta
type Story = StoryObj<typeof meta>

function renderRow(label: string, props: Parameters<typeof Checkbox>[0]): ReactElement {
  return (
    <div className="flex items-center gap-2">
      <Checkbox id={label} {...props} />
      <Label htmlFor={label}>{label}</Label>
    </div>
  )
}

export const Default: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-3">
      {renderRow('Не відмічено', {})}
      {renderRow('Відмічено', { defaultChecked: true })}
      {renderRow('З помилкою', { 'aria-invalid': true })}
      {renderRow('Недоступно', { disabled: true })}
      {renderRow('Недоступно, відмічено', { disabled: true, defaultChecked: true })}
    </div>
  )
}

/** `round`: the lime circle of a run-through item in checklists. */
export const Round: Story = {
  render: (): ReactElement => (
    <div className="flex flex-col gap-3">
      {renderRow('Купити хліб', { variant: 'round' })}
      {renderRow('Зробити бекап', { variant: 'round', defaultChecked: true })}
    </div>
  )
}
