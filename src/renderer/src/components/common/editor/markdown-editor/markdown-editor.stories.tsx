import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { MarkdownEditor } from './markdown-editor'

const meta = {
  title: 'Common/Editor/MarkdownEditor',
  component: MarkdownEditor,
  args: { id: 'md', value: '', onChange: () => undefined, minHeight: '140px', label: 'Текст' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MarkdownEditor>

export default meta
type Story = StoryObj<typeof meta>

function Demo({
  initial,
  maxLength,
  invalid
}: {
  initial: string
  maxLength?: number
  invalid?: boolean
}): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <MarkdownEditor
      id="md-demo"
      label="Текст"
      value={value}
      onChange={setValue}
      minHeight="140px"
      maxLength={maxLength}
      invalid={invalid}
      placeholder="Пишіть у Markdown: / — меню блоків, [[ — посилання на запис"
    />
  )
}

/** Type «/» for the block menu, «[[» for a record link (the mock API finds no records). */
export const Empty: Story = { render: (): ReactElement => <Demo initial="" /> }
export const Filled: Story = {
  render: (): ReactElement => (
    <Demo initial={'# Заголовок\n\n- пункт перший\n- пункт другий\n\nЗвичайний **текст**.'} />
  )
}
export const WithLimit: Story = {
  render: (): ReactElement => <Demo initial="Короткий текст" maxLength={100} />
}
export const Invalid: Story = {
  render: (): ReactElement => (
    <Demo initial={'Задовгий текст. '.repeat(10)} maxLength={50} invalid />
  )
}
