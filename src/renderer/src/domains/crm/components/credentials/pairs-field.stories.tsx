import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { PairRow } from '../../model/credential-form'
import { PairsField } from './pairs-field'

const ROWS: PairRow[] = [
  { key: 1, name: 'Код доступу', value: '', secret: true, hasValue: true },
  { key: 2, name: 'Кабінет', value: 'demo-user', secret: false, hasValue: false }
]

const meta = {
  title: 'Domains/Crm/Credentials/PairsField',
  component: PairsField,
  args: { id: 'pairs', pairs: ROWS, onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof PairsField>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [pairs, setPairs] = useState<PairRow[]>([])
  return <PairsField id="pairs" pairs={pairs} onChange={setPairs} />
}

export const Filled: Story = {}
export const Duplicate: Story = {
  args: { pairs: [ROWS[1], { ...ROWS[1], key: 3 }] }
}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
