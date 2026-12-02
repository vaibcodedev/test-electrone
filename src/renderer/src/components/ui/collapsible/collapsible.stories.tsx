import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Button } from '../button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../collapsible'

const meta = { title: 'UI/Collapsible', component: Collapsible } satisfies Meta<typeof Collapsible>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (): ReactElement => (
    <Collapsible className="w-72">
      <CollapsibleTrigger asChild>
        <Button variant="subtle">Показати деталі</Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">Прихований вміст блоку.</CollapsibleContent>
    </Collapsible>
  )
}

export const OpenByDefault: Story = {
  render: (): ReactElement => (
    <Collapsible className="w-72" defaultOpen>
      <CollapsibleTrigger asChild>
        <Button variant="subtle">Згорнути</Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">Вміст видно одразу.</CollapsibleContent>
    </Collapsible>
  )
}
