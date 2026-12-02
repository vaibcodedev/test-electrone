import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
  FieldLegend
} from '../field'
import { Input } from '../input'

const meta = { title: 'UI/Field', component: Field } satisfies Meta<typeof Field>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (): ReactElement => (
    <FieldSet className="w-80">
      <FieldLegend>Клієнт</FieldLegend>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="f-name">Назва</FieldLabel>
          <Input id="f-name" placeholder="Назва" />
          <FieldDescription>Як клієнт показується у списках.</FieldDescription>
        </Field>
        <Field data-invalid>
          <FieldLabel htmlFor="f-mail">Пошта</FieldLabel>
          <Input id="f-mail" defaultValue="не пошта" aria-invalid />
          <FieldError>Вкажіть коректну адресу</FieldError>
        </Field>
      </FieldGroup>
    </FieldSet>
  )
}
