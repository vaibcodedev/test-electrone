import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MonthInput } from './month-input'

function Demo(): ReactElement {
  const [month, setMonth] = useState('2027-06')
  return <MonthInput value={month} min="2026-12" max="2046-11" onChange={setMonth} />
}

const meta = {
  title: 'Mobile/MonthInput',
  component: MonthInput,
  args: { value: '2027-06', min: '2026-12', max: '2046-11', onChange: (): void => undefined }
} satisfies Meta<typeof MonthInput>

export default meta
type Story = StoryObj<typeof meta>

export const Interactive: Story = { render: (): ReactElement => <Demo /> }
