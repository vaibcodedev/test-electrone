import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { CodeLanguage } from '@/lib/format/code-language'
import { RecordMode } from '../../record/record-mode'
import { CodeEditor } from './code-editor'

const CODE = `const total = items.reduce((sum, item) => sum + item.price, 0)\nconsole.log(total)`

const meta = {
  title: 'Common/Editor/CodeEditor',
  component: CodeEditor,
  args: { value: CODE, language: 'typescript', className: 'w-120' }
} satisfies Meta<typeof CodeEditor>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ language }: { language: CodeLanguage }): ReactElement {
  const [value, setValue] = useState(CODE)
  return <CodeEditor value={value} onChange={setValue} language={language} className="w-120" />
}

export const Playground: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo language="typescript" /> }
export const Css: Story = { render: (): ReactElement => <Demo language="css" /> }
export const Empty: Story = { args: { value: '', placeholder: 'Вставте код…' } }
export const NoLineNumbers: Story = { args: { lineNumbers: false } }
export const ReadOnly: Story = { args: { readOnly: true } }
export const MaxHeight: Story = {
  args: {
    value: Array.from({ length: 30 }, (_, i) => `const line${i} = ${i}`).join('\n'),
    maxHeight: '200px'
  }
}
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <CodeEditor {...args} />
    </RecordMode>
  )
}
