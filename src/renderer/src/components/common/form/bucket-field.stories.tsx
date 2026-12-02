import type { ReactElement } from 'react'
import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { BucketField } from './bucket-field'

type Size = 'small' | 'mid' | 'large'
const BUCKETS: readonly Size[] = ['small', 'mid', 'large']
const LABELS: Record<Size, string> = {
  small: '1–10 людей',
  mid: '11–100 людей',
  large: '100+ людей'
}
const bucketOf = (text: string): Size | null =>
  (BUCKETS as readonly string[]).includes(text) ? (text as Size) : null

const meta = {
  title: 'Common/Form/BucketField',
  component: BucketField,
  args: {
    id: 'size',
    label: 'Розмір',
    value: '',
    buckets: BUCKETS,
    labels: LABELS,
    bucketOf,
    onChange: () => undefined
  }
} satisfies Meta<typeof BucketField>

export default meta
type Story = StoryObj<typeof meta>

function Demo({ initial }: { initial: string }): ReactElement {
  const [value, setValue] = useState(initial)
  return (
    <div className="w-72">
      <BucketField
        id="size"
        label="Розмір компанії"
        value={value}
        buckets={BUCKETS}
        labels={LABELS}
        bucketOf={bucketOf}
        onChange={setValue}
        placeholder="Оберіть розмір"
      />
    </div>
  )
}

export const Empty: Story = { render: (): ReactElement => <Demo initial="" /> }
export const Chosen: Story = { render: (): ReactElement => <Demo initial="mid" /> }
/** An old free text that matches no bucket stays visible until a bucket replaces it. */
export const LegacyText: Story = { render: (): ReactElement => <Demo initial="близько 50" /> }
