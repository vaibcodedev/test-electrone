import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import type { MainEventName } from '@shared/api'
import type { TextMenuRequest } from '@shared/domain/text-menu'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TextMenu } from './text-menu'

const meta = { title: 'Common/TextMenu/TextMenu', component: TextMenu } satisfies Meta<
  typeof TextMenu
>

export default meta
type Story = StoryObj<typeof meta>

const REQUEST: TextMenuRequest = {
  id: 1,
  x: 180,
  y: 120,
  keyboard: false,
  editable: true,
  hasSelection: true,
  link: null,
  can: { cut: true, copy: true, paste: true, selectAll: true },
  spelling: null
}

/** The menu is opened by main (`text-menu:open`); the story stands in for main and sends the request itself. */
function Demo({ request }: { request: TextMenuRequest }): ReactElement {
  const [fire] = useState(() => {
    const handlers = new Map<string, (payload: unknown) => void>()
    window.vault = {
      ...window.vault,
      on: (event: MainEventName, handler: (payload: unknown) => void) => {
        handlers.set(event, handler)
        return () => handlers.delete(event)
      }
    }
    return (): void => handlers.get('text-menu:open')?.(request)
  })
  return (
    <div className="flex w-72 flex-col gap-3">
      <Input aria-label="Поле" defaultValue="Текст у полі" />
      <Button variant="soft" onClick={fire}>
        Відкрити меню тексту
      </Button>
      <TextMenu />
    </div>
  )
}

export const Field: Story = { render: (): ReactElement => <Demo request={REQUEST} /> }
export const Link: Story = {
  render: (): ReactElement => (
    <Demo request={{ ...REQUEST, id: 2, editable: false, link: 'https://example.com' }} />
  )
}
export const Spelling: Story = {
  render: (): ReactElement => (
    <Demo request={{ ...REQUEST, id: 3, spelling: { suggestions: ['привіт', 'привід'] } }} />
  )
}
