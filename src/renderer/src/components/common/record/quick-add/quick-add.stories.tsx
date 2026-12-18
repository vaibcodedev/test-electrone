import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronDown } from 'lucide-react'
import { InputGroupButton } from '@/components/ui/input-group'
import { QuickAdd } from './quick-add'

const meta = {
  title: 'Common/Record/QuickAdd',
  component: QuickAdd,
  args: {
    label: 'Нова ідея',
    placeholder: 'Нова ідея: назва й Enter',
    value: '',
    onValueChange: () => undefined
  }
} satisfies Meta<typeof QuickAdd>

export default meta
type Story = StoryObj<typeof meta>

function Controlled(props: {
  initial?: string
  placeholder: string
  label: string
  reason?: string
  pending?: boolean
  submitText?: string
  invalid?: boolean
  withAction?: boolean
  quiet?: boolean
}): ReactElement {
  const { initial = '', invalid, withAction, ...rest } = props
  const [value, setValue] = useState(initial)
  return (
    <form className="w-[40rem] max-w-full" onSubmit={(e) => e.preventDefault()}>
      <QuickAdd
        {...rest}
        value={value}
        onValueChange={setValue}
        aria-invalid={invalid || undefined}
        actions={
          withAction ? (
            <InputGroupButton size="sm" variant="ghost">
              Переклад, приклад <ChevronDown />
            </InputGroupButton>
          ) : undefined
        }
      />
    </form>
  )
}

/** Empty: a ghost row, no button; click or Tab — the neutral inner ring (field-ring). */
export const Empty: Story = {
  render: (): ReactElement => (
    <Controlled label="Нова нотатка" placeholder="Нова нотатка: назва й Enter" />
  )
}

/** Typed: «Створити» appears. */
export const Typed: Story = {
  render: (): ReactElement => (
    <Controlled label="Нова ідея" placeholder="Нова ідея: назва й Enter" initial="Віджет погоди" />
  )
}

export const Creating: Story = {
  render: (): ReactElement => (
    <Controlled
      label="Нова закладка"
      placeholder="Вставте посилання й Enter"
      initial="example.com"
      pending
    />
  )
}

/** A wrong value: the outline and the focus ring turn red, «Створити» is off with the reason. */
export const Invalid: Story = {
  render: (): ReactElement => (
    <Controlled
      label="Нова закладка"
      placeholder="Вставте посилання й Enter"
      initial="not a link"
      invalid
      reason="Потрібне посилання на сайт"
    />
  )
}

/** The name is taken: the submit opens what exists. */
export const Existing: Story = {
  render: (): ReactElement => (
    <Controlled
      label="Нова компанія"
      placeholder="Нова компанія: назва й Enter"
      initial="Acme"
      submitText="Відкрити"
    />
  )
}

/** A control of its own inside the field and a quiet submit: the page has its lime button (Англійська). */
export const WithAction: Story = {
  render: (): ReactElement => (
    <Controlled
      label="Нове слово"
      placeholder="Нове слово: напр. rollout"
      initial="rollout"
      withAction
      quiet
    />
  )
}
