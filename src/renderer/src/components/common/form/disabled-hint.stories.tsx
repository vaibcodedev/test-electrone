import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { DisabledHint } from './disabled-hint'

const meta = {
  title: 'Common/Form/DisabledHint',
  component: DisabledHint,
  args: { children: <span /> }
} satisfies Meta<typeof DisabledHint>

export default meta
type Story = StoryObj<typeof meta>

/** Hover or focus the disabled button: the wrapper carries the tooltip. */
export const WithReason: Story = {
  render: (): ReactElement => (
    <DisabledHint reason="Заповніть: Назва">
      <Button variant="lime" disabled>
        Створити
      </Button>
    </DisabledHint>
  )
}

export const NoReason: Story = {
  render: (): ReactElement => (
    <DisabledHint>
      <Button variant="lime">Створити</Button>
    </DisabledHint>
  )
}
