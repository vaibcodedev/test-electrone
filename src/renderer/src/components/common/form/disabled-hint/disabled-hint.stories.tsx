import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArrowUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DisabledHint } from './'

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

/** An enabled icon button: `label` is its tooltip; once disabled, the reason takes its place. */
export const IconButtonLabel: Story = {
  render: (): ReactElement => (
    <DisabledHint label="Додати ідею">
      <Button variant="default" size="icon-sm" aria-label="Додати ідею">
        <ArrowUp />
      </Button>
    </DisabledHint>
  )
}
