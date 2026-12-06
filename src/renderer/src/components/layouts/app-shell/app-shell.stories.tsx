import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { AppShell } from './app-shell'

function Page(): ReactElement {
  return (
    <div className="p-6">
      <h1 className="font-display text-title">Сторінка</h1>
      <p className="mt-2 text-body text-muted-foreground">Тут відкривається поточний розділ.</p>
    </div>
  )
}

function Shell({ titleBarEnd }: { titleBarEnd?: string }): ReactElement {
  const router = createMemoryRouter([
    {
      path: '/',
      element: <AppShell titleBarEnd={titleBarEnd} />,
      children: [{ index: true, element: <Page /> }]
    }
  ])
  return (
    <div className="h-[36rem] w-[64rem] overflow-hidden rounded-2xl">
      <RouterProvider router={router} />
    </div>
  )
}

/** The window: title bar on the sage frame, the sidebar and the paper panel with the current page. */
const meta = {
  title: 'Layouts/AppShell',
  component: Shell,
  parameters: { ownRouter: true }
} satisfies Meta<typeof Shell>

export default meta
type Story = StoryObj<typeof meta>

export const Window: Story = {}
export const WithTitleBarEnd: Story = { args: { titleBarEnd: 'Кінець рядка' } }
