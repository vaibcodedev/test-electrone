import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { TEMPLATES } from '../boards.fixtures'
import { TemplateMenuItems } from './template-menu-items'

const meta = {
  title: 'Domains/Boards/TemplateMenuItems',
  component: TemplateMenuItems,
  args: { templates: TEMPLATES, onPick: () => undefined, onManage: () => undefined },
  // Shown in an open menu, as under a column.
  decorators: [
    (Story): ReactElement => (
      <DropdownMenu open>
        <DropdownMenuTrigger asChild>
          <Button variant="soft">Шаблони</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-64">
          <Story />
        </DropdownMenuContent>
      </DropdownMenu>
    )
  ]
} satisfies Meta<typeof TemplateMenuItems>

export default meta
type Story = StoryObj<typeof meta>

export const WithTemplates: Story = {}
export const Empty: Story = { args: { templates: [] } }
