import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { InlineTitle } from './inline-title'
import { RecordMode } from './record-mode'

const meta = {
  title: 'Common/Record/InlineTitle',
  component: InlineTitle,
  args: { value: 'Редизайн особистого кабінету', onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof InlineTitle>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState('Нова ідея')
  return <InlineTitle value={value} onChange={setValue} />
}

export const Playground: Story = {}
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
export const Empty: Story = { args: { value: '' } }
export const Invalid: Story = { args: { value: '', invalid: true } }
export const LongTitle: Story = { args: { value: 'Дуже довга назва запису. '.repeat(8) } }
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <InlineTitle {...args} />
    </RecordMode>
  )
}
