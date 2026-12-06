import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { NewApplicationButton } from './new-application-button'

/** The «+ Вакансія» button. */
const meta = {
  title: 'Domains/Jobs/Applications/NewApplicationButton',
  component: NewApplicationButton,
  args: { onCreated: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="p-4">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NewApplicationButton>

export default meta
type Story = StoryObj<typeof meta>

export const NewButton: Story = {}
export const Soft: Story = { args: { variant: 'soft', label: 'Додати' } }
