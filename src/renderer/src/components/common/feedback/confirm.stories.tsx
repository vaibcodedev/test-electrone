import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { Confirm } from './confirm'

// `Confirm` props are a union (trigger mode or controlled); the stories pick one, so `args` stay untyped.
const meta: Meta = { title: 'Common/Feedback/Confirm', component: Confirm }

export default meta
type Story = StoryObj

const noop = (): void => undefined

/** Trigger mode: the dialog keeps its own state. Focus starts on «Скасувати». */
export const WithTrigger: Story = {
  render: (): ReactElement => (
    <Confirm
      title="Видалити файл «Звіт.pdf»?"
      description="Файл буде видалено з диска без можливості відновлення."
      onConfirm={noop}
    >
      <Button variant="soft">Видалити файл</Button>
    </Confirm>
  )
}

/** Controlled and open at start; `destructive` is the default tone. */
export const Destructive: Story = {
  render: (): ReactElement => (
    <Confirm
      open
      onOpenChange={noop}
      title="Видалити файл «Звіт.pdf»?"
      description="Файл буде видалено з диска без можливості відновлення."
      onConfirm={noop}
    />
  )
}

/** `tone="default"`: a non-destructive confirmation with its own label. */
export const DefaultTone: Story = {
  render: (): ReactElement => (
    <Confirm
      open
      onOpenChange={noop}
      tone="default"
      title="Очистити кошик?"
      confirmLabel="Очистити"
      onConfirm={noop}
    />
  )
}

/** A long title without spaces wraps inside the dialog. */
export const LongTitle: Story = {
  render: (): ReactElement => (
    <Confirm
      open
      onOpenChange={noop}
      title="Видалити ааааааааааааааааааааааааааааааааааааааааааааааааааааааааааааааа?"
      onConfirm={noop}
    />
  )
}
