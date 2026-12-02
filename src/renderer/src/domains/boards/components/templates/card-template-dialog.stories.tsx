import type { Meta, StoryObj } from '@storybook/react-vite'
import { withSeed } from '@/lib/story/seed'
import { TAGS, TEMPLATES } from '../boards.fixtures'
import { CardTemplateDialog } from './card-template-dialog'

const meta = {
  title: 'Domains/Boards/CardTemplateDialog',
  component: CardTemplateDialog,
  args: { boardId: 'b1', template: null, open: true, onOpenChange: () => undefined },
  decorators: [withSeed([[['tags', 'list', null], TAGS]])]
} satisfies Meta<typeof CardTemplateDialog>

export default meta
type Story = StoryObj<typeof meta>

export const New: Story = {}
export const Edit: Story = { args: { template: TEMPLATES[0] } }
export const LongTitle: Story = { args: { template: TEMPLATES[2] } }
