import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { NavHideMenu } from './nav-hide-menu'

const meta = {
  title: 'Layouts/Sidebar/NavHideMenu',
  component: NavHideMenu,
  args: { place: { item: '/ideas' }, label: 'Ідеї', children: <span /> }
} satisfies Meta<typeof NavHideMenu>

export default meta
type Story = StoryObj<typeof meta>

/** Right click the entry: «Сховати…» and «Налаштувати меню…». */
export const Item: Story = {
  render: (args): ReactElement => (
    <NavHideMenu {...args}>
      <Button variant="ghost">Ідеї (права кнопка)</Button>
    </NavHideMenu>
  )
}
export const Hub: Story = {
  args: { place: { hub: 'work' }, label: 'Інструменти' },
  render: (args): ReactElement => (
    <NavHideMenu {...args}>
      <Button variant="ghost">Інструменти (права кнопка)</Button>
    </NavHideMenu>
  )
}
