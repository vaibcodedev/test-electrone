import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordMode } from '../record/record-mode'
import { StarRating } from './star-rating'

const meta = {
  title: 'Common/Form/StarRating',
  component: StarRating,
  args: { value: 3, onChange: () => undefined }
} satisfies Meta<typeof StarRating>

export default meta
type Story = StoryObj<typeof meta>

function Demo(): ReactElement {
  const [value, setValue] = useState(4)
  return <StarRating value={value} onChange={setValue} />
}

export const Playground: Story = {}
/** Click the chosen star again to reset to 0. */
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
export const NotRated: Story = { args: { value: 0 } }
export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <StarRating {...args} />
    </RecordMode>
  )
}
