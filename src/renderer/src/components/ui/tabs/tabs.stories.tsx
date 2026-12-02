import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../tabs'

const meta = { title: 'UI/Tabs', component: Tabs } satisfies Meta<typeof Tabs>

export default meta
type Story = StoryObj<typeof meta>

function renderTabs(variant: 'default' | 'line'): ReactElement {
  return (
    <Tabs defaultValue="notes">
      <TabsList variant={variant}>
        <TabsTrigger value="notes">Нотатки</TabsTrigger>
        <TabsTrigger value="links">Посилання</TabsTrigger>
        <TabsTrigger value="files" disabled>
          Файли
        </TabsTrigger>
      </TabsList>
      <TabsContent value="notes">Вміст вкладки «Нотатки».</TabsContent>
      <TabsContent value="links">Вміст вкладки «Посилання».</TabsContent>
    </Tabs>
  )
}

export const Default: Story = { render: (): ReactElement => renderTabs('default') }

export const Line: Story = { render: (): ReactElement => renderTabs('line') }

export const Vertical: Story = {
  render: (): ReactElement => (
    <Tabs defaultValue="a" orientation="vertical" className="flex-row">
      <TabsList variant="line">
        <TabsTrigger value="a">Загальне</TabsTrigger>
        <TabsTrigger value="b">Вигляд</TabsTrigger>
      </TabsList>
      <TabsContent value="a">Загальні налаштування.</TabsContent>
      <TabsContent value="b">Налаштування вигляду.</TabsContent>
    </Tabs>
  )
}
