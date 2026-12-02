import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChevronDown } from 'lucide-react'
import { Button } from '../button'
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from '../button-group'

const meta = { title: 'UI/ButtonGroup', component: ButtonGroup } satisfies Meta<typeof ButtonGroup>

export default meta
type Story = StoryObj<typeof meta>

export const Horizontal: Story = {
  render: (): ReactElement => (
    <ButtonGroup>
      <Button variant="outline">Назад</Button>
      <Button variant="outline">Далі</Button>
      <ButtonGroupSeparator />
      <Button variant="outline" size="icon" aria-label="Ще">
        <ChevronDown />
      </Button>
    </ButtonGroup>
  )
}

export const Vertical: Story = {
  render: (): ReactElement => (
    <ButtonGroup orientation="vertical">
      <ButtonGroupText>Режим</ButtonGroupText>
      <Button variant="outline">День</Button>
      <Button variant="outline">Тиждень</Button>
    </ButtonGroup>
  )
}
