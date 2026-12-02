import type { Meta, StoryObj } from '@storybook/react-vite'
import { TEMPLATES } from '../boards.fixtures'
import { CardTemplatesDialog } from './card-templates-dialog'

const meta = {
  title: 'Domains/Boards/CardTemplatesDialog',
  component: CardTemplatesDialog,
  args: { boardId: 'b1', templates: TEMPLATES, open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof CardTemplatesDialog>

export default meta
type Story = StoryObj<typeof meta>

export const WithTemplates: Story = {}
export const Empty: Story = { args: { templates: [] } }
