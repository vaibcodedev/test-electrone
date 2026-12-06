import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordLink } from './record-link'

/** A link to a record of another section. */
const meta = {
  title: 'Domains/Jobs/RecordLink',
  component: RecordLink,
  args: { label: 'Northwind Studio', onClick: () => undefined }
} satisfies Meta<typeof RecordLink>

export default meta
type Story = StoryObj<typeof meta>

export const Link: Story = {}
export const Long: Story = {
  args: { label: 'Міжнародна технологічна корпорація «Горизонт-Плюс»' },
  decorators: [
    (Story): ReactElement => (
      <div className="w-48">
        <Story />
      </div>
    )
  ]
}
