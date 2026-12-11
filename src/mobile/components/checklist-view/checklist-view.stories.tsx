import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ReactElement } from 'react'
import { AddContext } from '../../lib/add-context'
import { ChecklistView } from './checklist-view'

const ticking = {
  can: (): boolean => true,
  tick: (): void => undefined,
  dismiss: (): void => undefined
}

const meta = {
  title: 'Mobile/ChecklistView',
  component: ChecklistView,
  args: {
    items: [
      { text: 'Прогнати тести', hint: '', section: 'Перед релізом', done: true },
      { text: 'Оновити гайд', hint: 'Розділ і FAQ', section: 'Перед релізом', done: false },
      { text: 'Підняти версію', hint: '', section: 'Реліз', done: false }
    ]
  }
} satisfies Meta<typeof ChecklistView>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}

/** A run Vault takes ticks for: round checkboxes, the row is the label. */
export const Tickable: Story = {
  args: {
    tick: { run: 'r1' },
    items: [
      { id: 'a', text: 'Прогнати тести', hint: '', section: 'Перед релізом', done: true },
      { id: 'b', text: 'Оновити гайд', hint: 'Розділ і FAQ', section: 'Перед релізом', done: false }
    ]
  },
  render: (args): ReactElement => (
    <AddContext value={ticking}>
      <ChecklistView {...args} />
    </AddContext>
  )
}
