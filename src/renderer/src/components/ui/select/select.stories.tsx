import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from '../select'

const meta = { title: 'UI/Select', component: Select } satisfies Meta<typeof Select>

export default meta
type Story = StoryObj<typeof meta>

function renderSelect(
  trigger: Partial<Parameters<typeof SelectTrigger>[0]>,
  open?: boolean
): ReactElement {
  return (
    <div className="h-56">
      <Select defaultOpen={open} defaultValue={open ? 'idea' : undefined}>
        <SelectTrigger className="w-56" {...trigger}>
          <SelectValue placeholder="Тип запису" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Знання</SelectLabel>
            <SelectItem value="idea">Ідея</SelectItem>
            <SelectItem value="note">Нотатка</SelectItem>
          </SelectGroup>
          <SelectSeparator />
          <SelectGroup>
            <SelectLabel>Робота</SelectLabel>
            <SelectItem value="client">Клієнт</SelectItem>
            <SelectItem value="job" disabled>
              Вакансія
            </SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  )
}

export const Default: Story = { render: (): ReactElement => renderSelect({}) }

export const Open: Story = { render: (): ReactElement => renderSelect({}, true) }

export const Small: Story = { render: (): ReactElement => renderSelect({ size: 'sm' }) }

/** A filter beside soft buttons (the «English» row). */
export const Soft: Story = {
  render: (): ReactElement => renderSelect({ size: 'sm', variant: 'soft' })
}

export const Invalid: Story = { render: (): ReactElement => renderSelect({ 'aria-invalid': true }) }

export const Disabled: Story = { render: (): ReactElement => renderSelect({ disabled: true }) }
