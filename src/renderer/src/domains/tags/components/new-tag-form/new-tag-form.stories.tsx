import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import { NewTagForm } from './'

const meta = {
  title: 'Domains/Tags/NewTagForm',
  component: NewTagForm,
  args: { color: PALETTE[0], onCreated: () => undefined },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof NewTagForm>

export default meta
type Story = StoryObj<typeof meta>

/** «Створити» appears only with a name typed. */
export const Empty: Story = {}
