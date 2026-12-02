import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Label } from '../label'
import { RadioGroup, RadioGroupItem } from '../radio-group'

const meta = { title: 'UI/RadioGroup', component: RadioGroup } satisfies Meta<typeof RadioGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (): ReactElement => (
    <RadioGroup defaultValue="usd">
      {[
        ['uah', 'Гривня'],
        ['usd', 'Долар'],
        ['eur', 'Євро']
      ].map(([value, label]) => (
        <div key={value} className="flex items-center gap-2">
          <RadioGroupItem id={`r-${value}`} value={value} />
          <Label htmlFor={`r-${value}`}>{label}</Label>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <RadioGroupItem id="r-pln" value="pln" disabled />
        <Label htmlFor="r-pln">Злотий (недоступно)</Label>
      </div>
    </RadioGroup>
  )
}
