import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { PreCheck } from '@shared/domain/freelance'
import { ChecklistEditor } from './checklist-editor'
import { PLATFORM } from '../freelance.fixtures'

const meta = {
  title: 'Domains/Freelance/Platform/ChecklistEditor',
  component: ChecklistEditor,
  args: { items: PLATFORM.preChecklist, onChange: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="max-w-md">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ChecklistEditor>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [items, setItems] = useState<PreCheck[]>([{ id: 'c1', label: 'Перший пункт' }])
  return <ChecklistEditor items={items} onChange={setItems} />
}

export const Filled: Story = {}
export const Empty: Story = { args: { items: [] } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
