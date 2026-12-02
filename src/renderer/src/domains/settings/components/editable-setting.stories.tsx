import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EditableSetting } from './editable-setting'

const meta = {
  title: 'Domains/Settings/EditableSetting',
  component: EditableSetting,
  args: {
    label: 'Ім’я в експорті',
    hint: 'Підставляється в шапку експортованих документів.',
    value: 'Олена Коваль',
    emptyText: 'Не вказано',
    placeholder: 'Ваше ім’я',
    maxLength: 60,
    tooLong: 'Скоротіть до 60 символів',
    tidy: (text: string) => text.replace(/\s+/g, ' '),
    finish: (text: string) => text.trim(),
    rule: 'Без переносів рядка',
    onSave: () => Promise.resolve()
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EditableSetting>

export default meta
type Story = StoryObj<typeof meta>

export const Filled: Story = {}
export const Empty: Story = { args: { value: '' } }
export const LongValue: Story = { args: { value: 'Дуже довге значення. '.repeat(8) } }
