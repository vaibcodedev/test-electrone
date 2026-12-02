import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EMAIL_ERROR, isLikelyEmail } from '@shared/domain/common'
import { CheckedField } from './checked-field'

const meta = {
  title: 'Domains/Crm/Client/CheckedField',
  component: CheckedField,
  args: {
    label: 'Email',
    value: 'olena@example.com',
    onSave: () => undefined,
    check: isLikelyEmail,
    error: EMAIL_ERROR,
    type: 'email',
    placeholder: 'name@company.com'
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CheckedField>

export default meta
type Story = StoryObj<typeof meta>

export const Valid: Story = {}
export const Empty: Story = { args: { value: '' } }
/** Not an email: the error shows after leaving the field. */
export const Invalid: Story = { args: { value: 'olena@' } }
