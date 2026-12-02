import { useState, type ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { SearchInput } from './search-input'

const meta = {
  title: 'Common/Data/SearchInput',
  component: SearchInput,
  args: { value: '', onChange: () => undefined }
} satisfies Meta<typeof SearchInput>

export default meta
type Story = StoryObj<typeof meta>

function Controlled({ initial }: { initial: string }): ReactElement {
  const [value, setValue] = useState(initial)
  return <SearchInput value={value} onChange={setValue} />
}

/** Type to see the ✕; Esc clears the text. */
export const Playground: Story = { render: (): ReactElement => <Controlled initial="" /> }

export const WithText: Story = { render: (): ReactElement => <Controlled initial="react" /> }

export const CustomPlaceholder: Story = { args: { placeholder: 'Пошук у знаннях' } }

/** Narrower than 18rem: the field shrinks instead of overflowing. */
export const NarrowRow: Story = {
  render: (): ReactElement => (
    <div className="flex w-52">
      <Controlled initial="дуже довгий пошуковий запит" />
    </div>
  )
}
