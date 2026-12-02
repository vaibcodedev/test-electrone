import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { LoadError } from './load-error'

const meta = {
  title: 'Common/Feedback/LoadError',
  component: LoadError,
  args: { title: 'Не вдалося завантажити ідеї', onRetry: () => undefined },
  // `h-full` inside: give it a bounded height.
  decorators: [
    (Story): ReactElement => (
      <div className="h-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof LoadError>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const LongTitle: Story = {
  args: { title: 'Не вдалося завантажити розділ «Фінанси → Виплати з платформ за обраний період»' }
}
