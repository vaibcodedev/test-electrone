import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InlineText } from './inline-text'

const meta = {
  title: 'Common/Form/InlineText',
  component: InlineText,
  args: { value: 'Підготовка до релізу', label: 'Назва розділу', onCommit: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof InlineText>

export default meta
type Story = StoryObj<typeof meta>

/** Hover for the pencil; Enter or blur commits, Esc restores the saved value. */
export const Playground: Story = {}
export const Empty: Story = { args: { value: '', placeholder: 'Назва розділу' } }
export const LongValue: Story = {
  args: { value: 'Дуже довга назва розділу, що не вміщується в один рядок поля' }
}
