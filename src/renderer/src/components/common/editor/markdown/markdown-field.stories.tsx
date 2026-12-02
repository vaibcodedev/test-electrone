import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../../record/record-mode'
import { MarkdownField } from './markdown'

const meta = {
  title: 'Common/Editor/MarkdownField',
  component: MarkdownField,
  args: { value: '', onChange: () => undefined, label: 'Опис' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-120">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof MarkdownField>

export default meta
type Story = StoryObj<typeof meta>

function Demo({
  initial,
  defaultMode
}: {
  initial: string
  defaultMode?: 'edit' | 'preview'
}): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <MarkdownField
      label="Опис"
      value={value}
      onChange={setValue}
      defaultMode={defaultMode}
      maxLength={200}
    />
  )
}

const TEXT = '## План\n\n- Макети\n- [x] Бюджет\n- [ ] Договір\n\nДеталі — у **додатку**.'

export const Empty: Story = { render: (): ReactElement => <Demo initial="" /> }
export const Writing: Story = {
  render: (): ReactElement => <Demo initial={TEXT} defaultMode="edit" />
}
export const Preview: Story = {
  render: (): ReactElement => <Demo initial={TEXT} defaultMode="preview" />
}
export const OverLimit: Story = {
  render: (): ReactElement => <Demo initial={'Довгий текст. '.repeat(20)} defaultMode="edit" />
}
export const ViewMode: Story = {
  args: { value: TEXT },
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <MarkdownField {...args} />
    </RecordMode>
  )
}
