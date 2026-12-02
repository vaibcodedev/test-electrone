import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '../resizable'

const meta = {
  title: 'UI/Resizable',
  component: ResizablePanelGroup
} satisfies Meta<typeof ResizablePanelGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Horizontal: Story = {
  render: (): ReactElement => (
    <ResizablePanelGroup orientation="horizontal" className="h-40 w-[28rem] rounded-2xl border">
      <ResizablePanel defaultSize={40} className="p-3">
        Список
      </ResizablePanel>
      <ResizableHandle withHandle />
      <ResizablePanel defaultSize={60} className="p-3">
        Запис
      </ResizablePanel>
    </ResizablePanelGroup>
  )
}
