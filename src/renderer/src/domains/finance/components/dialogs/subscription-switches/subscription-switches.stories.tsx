import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SubscriptionSwitches } from './'

const meta = {
  title: 'Finance/SubscriptionSwitches',
  component: SubscriptionSwitches,
  args: {
    id: 's',
    ownExpense: true,
    onOwnExpense: () => undefined,
    essential: true,
    onEssential: () => undefined,
    onActive: () => undefined
  }
} satisfies Meta<typeof SubscriptionSwitches>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ editing }: { editing: boolean }): ReactElement {
  const [own, setOwn] = useState(true)
  const [essential, setEssential] = useState(true)
  const [active, setActive] = useState(true)
  return (
    <div className="flex w-96 flex-col gap-4">
      <SubscriptionSwitches
        id="demo"
        ownExpense={own}
        onOwnExpense={setOwn}
        essential={essential}
        onEssential={setEssential}
        active={editing ? active : undefined}
        onActive={setActive}
      />
    </div>
  )
}

export const New: Story = { render: () => <Demo editing={false} /> }
export const Editing: Story = { render: () => <Demo editing /> }
