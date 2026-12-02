import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button'
import { Spinner } from '../spinner'

const meta = { title: 'UI/Spinner', component: Spinner } satisfies Meta<typeof Spinner>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const InButton: Story = {
  render: (): ReactElement => (
    <Button variant="lime" disabled>
      <Spinner /> Зберігаю…
    </Button>
  )
}
