import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { PALETTE } from '@shared/colors'
import { ColorSwatches } from './color-swatches'

const meta = {
  title: 'Common/Form/ColorSwatches',
  component: ColorSwatches,
  args: { value: null, onChange: () => undefined }
} satisfies Meta<typeof ColorSwatches>

export default meta
type Story = StoryObj<typeof meta>

function Demo({
  allowNone,
  colors
}: {
  allowNone?: boolean
  colors?: readonly string[]
}): ReactElement {
  const [value, setValue] = useState<string | null>(colors?.[1] ?? PALETTE[2])
  return <ColorSwatches value={value} onChange={setValue} allowNone={allowNone} colors={colors} />
}

export const Playground: Story = { args: { value: PALETTE[0], onChange: () => undefined } }
export const Interactive: Story = { render: (): ReactElement => <Demo /> }
export const WithNone: Story = { render: (): ReactElement => <Demo allowNone /> }
/** Custom colours (platforms): the tick contrasts with a dark swatch too. */
export const CustomColors: Story = {
  render: (): ReactElement => <Demo colors={['#14160f', '#ffffff', '#ff5a1f', '#2d6cdf']} />
}
