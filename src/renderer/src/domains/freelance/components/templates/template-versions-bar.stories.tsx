import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { TemplateVersionsBar } from './template-versions-bar'
import { inRecord } from '@/lib/storybook/in-record'

const ALL = [
  { name: 'Українська', body: 'Вітаю!' },
  { name: 'English', body: 'Hello!' }
]

const meta = {
  title: 'Domains/Freelance/Templates/TemplateVersionsBar',
  component: TemplateVersionsBar,
  args: {
    all: ALL,
    active: 0,
    onActive: () => undefined,
    onRename: () => undefined,
    onAdd: () => undefined,
    onRemove: () => undefined
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-[560px]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof TemplateVersionsBar>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [active, setActive] = useState(0)
  return (
    <TemplateVersionsBar
      all={ALL}
      active={active}
      onActive={setActive}
      onRename={() => undefined}
      onAdd={() => undefined}
      onRemove={() => undefined}
    />
  )
}

export const ViewTwoVersions: Story = { decorators: [inRecord(false)] }
export const EditTwoVersions: Story = { decorators: [inRecord(true)] }
export const EditSingle: Story = {
  args: { all: [{ name: '', body: 'Вітаю!' }] },
  decorators: [inRecord(true)]
}
export const Interactive: Story = {
  decorators: [inRecord(true)],
  render: (): ReactElement => <Demo />
}
