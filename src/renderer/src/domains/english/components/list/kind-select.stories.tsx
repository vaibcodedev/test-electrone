import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { EntryKind } from '@shared/domain/english'
import { KindSelect } from './kind-select'

function Stateful({ initial }: { initial: EntryKind | undefined }): ReactElement {
  const [kind, setKind] = useState<EntryKind | undefined>(initial)
  return <KindSelect value={kind} onChange={setKind} />
}

const meta = {
  title: 'Domains/English/KindSelect',
  component: Stateful,
  args: { initial: undefined }
} satisfies Meta<typeof Stateful>

export default meta
type Story = StoryObj<typeof meta>

export const AllKinds: Story = {}
export const Rules: Story = { args: { initial: 'rule' } }
