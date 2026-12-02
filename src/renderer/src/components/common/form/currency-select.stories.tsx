import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { Currency } from '@shared/domain/crm'
import { CurrencySelect } from './currency-select'

const meta = {
  title: 'Common/Form/CurrencySelect',
  component: CurrencySelect,
  args: { value: 'USD', onChange: () => undefined }
} satisfies Meta<typeof CurrencySelect>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ size }: { size?: 'default' | 'sm' }): ReactElement {
  const [value, setValue] = useState<Currency>('UAH')
  return <CurrencySelect value={value} onChange={setValue} size={size} className="w-28" />
}

export const Playground: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
export const Small: Story = { render: (): ReactElement => <Demo size="sm" /> }
