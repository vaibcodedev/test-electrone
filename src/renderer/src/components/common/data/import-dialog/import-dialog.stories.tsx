import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '@/components/ui/button'
import { ImportDialog } from './import-dialog'

const meta = {
  title: 'Common/Data/ImportDialog',
  component: ImportDialog,
  args: { kind: 'idea', open: true, onOpenChange: () => undefined }
} satisfies Meta<typeof ImportDialog>

export default meta
type Story = StoryObj<typeof meta>

/** Open at start: paste JSON or an AI answer, pick a file, copy the ready prompt. Importing needs main, so it only reports an empty answer here. */
export const Open: Story = {}

export const OtherKind: Story = { args: { kind: 'question' } }

function WithTrigger(): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="soft" onClick={() => setOpen(true)}>
        Імпорт з JSON
      </Button>
      <ImportDialog kind="bookmark" open={open} onOpenChange={setOpen} />
    </>
  )
}

export const Closed: Story = { render: (): ReactElement => <WithTrigger /> }
