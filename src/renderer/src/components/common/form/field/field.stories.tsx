import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { RecordMode } from '../../record/record-mode'
import { MarkdownField } from '../../editor/markdown'
import { Field } from './field'

const meta = {
  title: 'Common/Form/Field',
  component: Field,
  args: { label: 'Назва', htmlFor: 'f-title', children: null },
  decorators: [
    (Story): ReactElement => (
      <div className="w-80">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof Field>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {
  render: (args): ReactElement => (
    <Field {...args}>
      <Input id="f-title" defaultValue="Редизайн лендінгу" />
    </Field>
  )
}

export const Hint: Story = {
  render: (args): ReactElement => (
    <Field {...args} hint="Показується в списку та пошуку">
      <Input id="f-title" />
    </Field>
  )
}

export const Required: Story = {
  render: (args): ReactElement => (
    <Field {...args} required>
      <Input id="f-title" />
    </Field>
  )
}

export const WithError: Story = {
  render: (args): ReactElement => (
    <Field {...args} error="Назва занадто довга">
      <Input id="f-title" defaultValue="Дуже довга назва" aria-invalid />
    </Field>
  )
}

export const CharCounter: Story = {
  render: (args): ReactElement => (
    <Field {...args} label="Нотатка" htmlFor="f-note">
      <Textarea id="f-note" maxLength={100} defaultValue={'Текст біля ліміту. '.repeat(5)} />
    </Field>
  )
}

export const ViewMode: Story = {
  render: (args): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <Field {...args} htmlFor="f-view">
        <Input id="f-view" defaultValue="Редизайн лендінгу" />
      </Field>
    </RecordMode>
  )
}

/**
 * Label → value while reading: one visible distance (K, docs/design-system.md §8) for a short text, a long text and
 * Markdown that opens with a heading — the values start at the top of their capitals.
 */
export const ViewModeDistance: Story = {
  render: (): ReactElement => (
    <RecordMode mode={{ editing: false, setEditing: () => undefined }}>
      <div className="flex flex-col gap-5">
        <Field label="Посилання" htmlFor="f-link">
          <Input id="f-link" defaultValue="https://example.com/ai/13" />
        </Field>
        <Field label="Коротко" htmlFor="f-short">
          <Textarea
            id="f-short"
            defaultValue="Що це й навіщо: два рядки, щоб видно було другий рядок тексту."
          />
        </Field>
        <MarkdownField
          label="Вміст"
          value={'## Деталі\n\nПерший абзац тексту.'}
          onChange={() => undefined}
        />
      </div>
    </RecordMode>
  )
}
