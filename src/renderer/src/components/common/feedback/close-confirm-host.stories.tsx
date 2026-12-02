import { useEffect, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useUi, type CloseAsk } from '@/stores/ui-store'
import { CloseConfirmHost } from './close-confirm-host'

type Question = Omit<CloseAsk, 'keep' | 'discard'>

/** The host reads its question from the UI store: asks it on mount and clears it on leave. */
function Asker({ ask }: { ask: Question }): null {
  useEffect(() => {
    useUi.getState().askClose({ keep: () => undefined, discard: () => undefined, ...ask })
    return () => useUi.getState().askClose(null)
  }, [ask])
  return null
}

function Asked({ ask }: { ask: Question }): ReactElement {
  return (
    <>
      <Asker ask={ask} />
      <CloseConfirmHost />
    </>
  )
}

const meta = {
  title: 'Common/Feedback/CloseConfirmHost',
  component: CloseConfirmHost
} satisfies Meta<typeof CloseConfirmHost>

export default meta
type Story = StoryObj<typeof meta>

const CHANGED: Question = {}
const FRESH: Question = { fresh: true }
const BLOCKED: Question = { blocked: 'Виправте поле «Назва»' }

export const Changed: Story = { render: (): ReactElement => <Asked ask={CHANGED} /> }

/** A record created a moment ago: «Не зберігати» means it is not created at all. */
export const Fresh: Story = { render: (): ReactElement => <Asked ask={FRESH} /> }

/** A field has an error: «Зберегти» is off, with the reason. */
export const Blocked: Story = { render: (): ReactElement => <Asked ask={BLOCKED} /> }
