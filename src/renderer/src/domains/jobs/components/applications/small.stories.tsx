import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { EditorSkeleton } from './editor-skeleton'
import { MissingApplication } from './missing-application'
import { NewApplicationButton } from './new-application-button'

/** The small pieces of the vacancy editor: loading skeleton, «not found» state, the «+ Вакансія» button. */
const meta = {
  title: 'Domains/Jobs/Applications/Small',
  component: EditorSkeleton,
  decorators: [
    (Story): ReactElement => (
      <div className="h-[420px] w-[560px] overflow-hidden rounded-2xl bg-card">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof EditorSkeleton>

export default meta
type Story = StoryObj<typeof meta>

export const Skeleton: Story = {}
export const Missing: Story = {
  render: (): ReactElement => <MissingApplication onClose={() => undefined} />
}
export const NewButton: Story = {
  decorators: [
    (Story): ReactElement => (
      <div className="p-4">
        <Story />
      </div>
    )
  ],
  render: (): ReactElement => <NewApplicationButton onCreated={() => undefined} />
}
export const NewButtonSoft: Story = {
  render: (): ReactElement => (
    <div className="p-4">
      <NewApplicationButton variant="soft" label="Додати" onCreated={() => undefined} />
    </div>
  )
}
