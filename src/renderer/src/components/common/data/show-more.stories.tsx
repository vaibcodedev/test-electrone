import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ShowMore } from './show-more'

const LONG =
  'Замикання — це функція разом із лексичним оточенням, у якому вона була створена. Завдяки цьому внутрішня функція має доступ до змінних зовнішньої, навіть коли зовнішня вже завершилась. Це основа модулів, каррування та хуків у React. На співбесіді варто навести приклад лічильника й пояснити, чому змінна не збирається збирачем сміття.'

const meta = {
  title: 'Common/Data/ShowMore',
  component: ShowMore,
  args: {
    enabled: 'auto',
    collapsedClass: 'line-clamp-3',
    children: <p className="text-body">{LONG}</p>
  },
  decorators: [
    (Story): ReactElement => (
      <div className="w-96">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof ShowMore>

export default meta
type Story = StoryObj<typeof meta>

/** `auto`: folded only because the text really is taller than three lines (measured). */
export const Auto: Story = {}

/** A short text gets neither the button nor the fade. */
export const AutoShort: Story = {
  args: { children: <p className="text-body">Коротка нотатка.</p> }
}

/** `true`: the caller already knows the text is long. */
export const Forced: Story = { args: { enabled: true, collapsedClass: 'max-h-16 overflow-hidden' } }

export const Disabled: Story = { args: { enabled: false } }

export const CustomLabel: Story = { args: { moreLabel: 'Читати далі' } }
