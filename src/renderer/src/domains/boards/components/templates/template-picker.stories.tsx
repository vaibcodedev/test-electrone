import type { ReactElement } from 'react'
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import type { CardTemplate } from '@shared/domain/boards'
import { CardTemplatesContext } from '../../model/card-templates'
import { TEMPLATES } from '../boards.fixtures'
import { TemplatePicker } from './template-picker'

/** The board page's templates (the picker renders nothing outside a board). */
function onBoard(templates: CardTemplate[]): Decorator {
  return function OnBoard(Story): ReactElement {
    return (
      <CardTemplatesContext value={{ boardId: 'b1', templates, manage: () => undefined }}>
        <Story />
      </CardTemplatesContext>
    )
  }
}

const meta = {
  title: 'Domains/Boards/TemplatePicker',
  component: TemplatePicker,
  args: { columnId: 'col1' }
} satisfies Meta<typeof TemplatePicker>

export default meta
type Story = StoryObj<typeof meta>

export const WithTemplates: Story = { decorators: [onBoard(TEMPLATES)] }
export const NoTemplates: Story = { decorators: [onBoard([])] }
export const Small: Story = { args: { size: 'icon-xs' }, decorators: [onBoard(TEMPLATES)] }
