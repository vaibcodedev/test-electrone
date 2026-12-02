import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '@/components/common/record/record-mode'
import { COMPONENT } from '../components.fixtures'
import { CoverField } from './cover-field'

const meta = {
  title: 'Domains/Components/CoverField',
  component: CoverField,
  args: { item: COMPONENT },
  decorators: [
    (Story): ReactElement => (
      <div className="w-72">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof CoverField>

export default meta
type Story = StoryObj<typeof meta>

/** Editing: the drop zone for a cover (drag a file or paste). */
export const Editing: Story = {}
/** Reading with no cover: nothing is drawn. */
export const ViewingWithoutCover: Story = {
  decorators: [
    (Story): ReactElement => (
      <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
        <Story />
      </RecordMode>
    )
  ]
}
