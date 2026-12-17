import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Textarea } from '@/components/ui/textarea'
import { OptionalFields } from './'

const field = (label: string): ReactElement => <Textarea aria-label={label} placeholder={label} />

const meta = {
  title: 'Common/Record/OptionalFields',
  component: OptionalFields,
  args: {
    fields: [
      { id: 'cause', label: 'Чому так', filled: false, content: field('Чому так') },
      { id: 'error', label: 'Текст помилки', filled: false, content: field('Текст помилки') }
    ]
  },
  decorators: [
    (Story): ReactElement => (
      <div className="flex w-[480px] flex-col gap-5">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof OptionalFields>

export default meta
type Story = StoryObj<typeof meta>

/** Both empty: one row of «+» buttons. */
export const Folded: Story = {}
/** A filled field shows; the empty one stays a button. */
export const OneFilled: Story = {
  args: {
    fields: [
      { id: 'cause', label: 'Чому так', filled: true, content: field('Чому так') },
      { id: 'error', label: 'Текст помилки', filled: false, content: field('Текст помилки') }
    ]
  }
}
