import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NotFoundPage } from './not-found-page'

const meta = {
  title: 'Common/Feedback/NotFoundPage',
  component: NotFoundPage,
  decorators: [
    (Story): ReactElement => (
      <div className="h-[28rem]">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NotFoundPage>

export default meta
type Story = StoryObj<typeof meta>

/** An unknown address is not an error: nothing goes to the log. «На головну» navigates the story's memory router. */
export const Default: Story = {}
