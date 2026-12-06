import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { RouteError } from './route-error'

function Failing({ error }: { error: Error }): ReactElement {
  const router = createMemoryRouter([
    {
      path: '/',
      element: null,
      loader: () => {
        throw error
      },
      errorElement: <RouteError />
    }
  ])
  return (
    <div className="h-96">
      <RouterProvider router={router} />
    </div>
  )
}

/** The route-level error screen (React Router `errorElement`). */
const meta = {
  title: 'Common/Feedback/RouteError',
  component: Failing,
  parameters: { ownRouter: true },
  args: { error: new Error('Cannot read properties of undefined') }
} satisfies Meta<typeof Failing>

export default meta
type Story = StoryObj<typeof meta>

export const Crash: Story = {}
/** After an update the old window asks for files that no longer exist. */
export const Stale: Story = {
  args: { error: new Error('Failed to fetch dynamically imported module: x.js') }
}
