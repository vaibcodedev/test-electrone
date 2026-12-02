import type { ReactElement } from 'react'
import { useEffect } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { useUi } from '@/stores/ui-store'
import { CommandPalette } from './command-palette'

function OpenPalette(): ReactElement {
  useEffect(() => {
    useUi.getState().setPaletteOpen(true)
    return () => useUi.getState().setPaletteOpen(false)
  }, [])
  return <CommandPalette />
}

const meta = {
  title: 'Domains/Search/CommandPalette',
  component: CommandPalette,
  render: (): ReactElement => <OpenPalette />
} satisfies Meta<typeof CommandPalette>

export default meta
type Story = StoryObj<typeof meta>

/** Ctrl+K opened with nothing typed and an empty base (the mock API answers with empty lists). */
export const Open: Story = {}
