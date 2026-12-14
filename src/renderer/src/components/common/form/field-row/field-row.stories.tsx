import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Field } from '../field'
import { NumberField } from '../number-field'
import { CurrencySelect } from '../currency-select'
import { Input } from '@/components/ui/input'
import { FieldRow } from './'

const meta = {
  title: 'Common/Form/FieldRow',
  component: FieldRow,
  args: { children: null },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof FieldRow>

export default meta
type Story = StoryObj<typeof meta>

/** A sum and its currency: the currency column is the same width in every dialog. */
export const Money: Story = {
  render: (): ReactElement => (
    <FieldRow columns="money">
      <NumberField label="Сума" currency="UAH" value={1200} onCommit={() => {}} />
      <Field label="Валюта">
        <CurrencySelect value="UAH" onChange={() => {}} />
      </Field>
    </FieldRow>
  )
}

/** A long label wraps, the controls still stand on one line; a hint under one field starts the messages row. */
export const LongLabel: Story = {
  render: (): ReactElement => (
    <FieldRow>
      <NumberField
        label="З них відсотки й комісія"
        optional
        currency="UAH"
        value={null}
        onCommit={() => {}}
        hint="Лише ця частина стане витратою"
      />
      <Field label="За який місяць">
        <Input defaultValue="Грудень 2026" />
      </Field>
    </FieldRow>
  )
}

/** Two sums of one currency and the currency (a withdrawal: amount, fee). */
export const MoneyPair: Story = {
  render: (): ReactElement => (
    <FieldRow columns="money-pair">
      <NumberField label="Сума" currency="USD" value={500} onCommit={() => {}} />
      <NumberField label="Комісія за виплату" currency="USD" value={2} onCommit={() => {}} />
      <Field label="Валюта">
        <CurrencySelect value="USD" onChange={() => {}} />
      </Field>
    </FieldRow>
  )
}

/** A field alone in the row takes all of it. */
export const Alone: Story = {
  render: (): ReactElement => (
    <FieldRow>
      <Field label="Вид">
        <Input defaultValue="Зарплата" />
      </Field>
    </FieldRow>
  )
}
