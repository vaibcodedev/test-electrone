import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Field } from '../../form/field'
import { TextField } from '../../form/text-field'
import { EntityAside } from '../entity-aside'
import { InlineTitle } from '../inline-title'
import { DetailPane } from './detail-pane'

const ENTITY = { type: 'idea', id: 'i1' } as const

const meta = {
  title: 'Common/Record/DetailPane',
  component: DetailPane,
  args: { entity: ENTITY, onClose: () => undefined, onDelete: () => undefined, children: null },
  decorators: [
    (Story): ReactElement => (
      <div className="flex h-120 w-4xl">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof DetailPane>

export default meta
type Story = StoryObj<typeof meta>

function renderBody(title: string): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <InlineTitle value={title} onChange={() => undefined} />
      <TextField
        label="Джерело"
        value={title ? 'Розмова з клієнтом' : ''}
        onSave={() => undefined}
      />
      <Field label="Нотатка" htmlFor="note">
        <span id="note">Потрібно прорахувати терміни.</span>
      </Field>
    </div>
  )
}

/** Opens for viewing; «Редагувати» (or E) switches to edit mode, «Скасувати» / «Зберегти» confirm. */
export const WithAside: Story = {
  render: (args): ReactElement => (
    <DetailPane
      {...args}
      aside={<EntityAside entity={ENTITY} tags={[]} onTagsChange={() => undefined} />}
    >
      {renderBody('Редизайн особистого кабінету')}
    </DetailPane>
  )
}
export const NoAside: Story = {
  render: (args): ReactElement => (
    <DetailPane {...args}>{renderBody('Лише назва й поле')}</DetailPane>
  )
}
/** A record with only a title shows the hint on how to fill it in. */
export const OnlyTitle: Story = {
  render: (args): ReactElement => (
    <DetailPane {...args}>
      <InlineTitle value="Порожня ідея" onChange={() => undefined} />
    </DetailPane>
  )
}
