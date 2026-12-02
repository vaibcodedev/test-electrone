import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut
} from '../command'

const meta = { title: 'UI/Command', component: Command } satisfies Meta<typeof Command>

export default meta
type Story = StoryObj<typeof meta>

export const Palette: Story = {
  render: (): ReactElement => (
    <Command className="w-96 rounded-2xl border">
      <CommandInput placeholder="Пошук розділів і записів…" />
      <CommandList>
        <CommandEmpty>Нічого не знайдено</CommandEmpty>
        <CommandGroup heading="Розділи">
          <CommandItem>
            Ідеї <CommandShortcut>Alt+1</CommandShortcut>
          </CommandItem>
          <CommandItem>
            Нотатки <CommandShortcut>Alt+2</CommandShortcut>
          </CommandItem>
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Дії">
          <CommandItem>Додати швидко</CommandItem>
        </CommandGroup>
      </CommandList>
    </Command>
  )
}
