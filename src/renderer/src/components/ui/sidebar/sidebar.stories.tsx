import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Lightbulb, NotebookPen } from 'lucide-react'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider
} from '../sidebar'

const meta = { title: 'UI/Sidebar', component: Sidebar } satisfies Meta<typeof Sidebar>

export default meta
type Story = StoryObj<typeof meta>

/** `collapsible="none"` keeps the sidebar in the flow; the real one is fixed to the window edge. */
export const Menu: Story = {
  render: (): ReactElement => (
    <SidebarProvider className="min-h-0">
      <Sidebar collapsible="none" className="h-80 rounded-2xl border">
        <SidebarHeader>Vault</SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Знання</SidebarGroupLabel>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton isActive>
                  <Lightbulb /> Ідеї
                </SidebarMenuButton>
                <SidebarMenuBadge>12</SidebarMenuBadge>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton>
                  <NotebookPen /> Нотатки
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
    </SidebarProvider>
  )
}
