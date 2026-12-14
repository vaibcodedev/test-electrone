import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { ImpactItem } from '@shared/domain/system'
import { Button } from '@/components/ui/button'
import {
  deleteTitle,
  emptyTrashText,
  purgeImpactText,
  trashImpactText
} from '@/lib/format/delete-impact'
import { Confirm } from './'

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

const PROJECT_IMPACT: ImpactItem[] = [
  { kind: 'credential', count: 3 },
  { kind: 'payment', count: 2 },
  { kind: 'time', count: 5 },
  { kind: 'board', count: 1, detach: true }
]

/** «У кошик» of a record that takes something along (`trash.impact` → `trashImpactText`). */
export const TrashImpact: Story = {
  render: (): ReactElement => (
    <Confirm
      open
      onOpenChange={noop}
      title={deleteTitle('project')}
      description={trashImpactText('project', PROJECT_IMPACT)}
      confirmLabel="У кошик"
      onConfirm={noop}
    />
  )
}

/** «Видалити назавжди?» in the trash: what goes for good, secrets included. */
export const PurgeImpact: Story = {
  render: (): ReactElement => (
    <Confirm
      open
      onOpenChange={noop}
      title="Видалити назавжди?"
      description={purgeImpactText('project', 'Сайт для кав’ярні', PROJECT_IMPACT)}
      confirmLabel="Видалити назавжди"
      onConfirm={noop}
    />
  )
}

/** «Очистити кошик?» with what goes along with everything in it. */
export const EmptyTrashImpact: Story = {
  render: (): ReactElement => (
    <Confirm
      open
      onOpenChange={noop}
      title="Очистити кошик?"
      description={emptyTrashText(12, [
        { kind: 'credential', count: 4 },
        { kind: 'card', count: 24 },
        { kind: 'file', count: 3 }
      ])}
      confirmLabel="Очистити кошик"
      onConfirm={noop}
    />
  )
}
