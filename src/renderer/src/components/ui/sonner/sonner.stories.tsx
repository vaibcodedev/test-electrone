import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { toast } from 'sonner'
import { Button } from '../button'
import { Toaster } from '../sonner'

const meta = { title: 'UI/Sonner', component: Toaster } satisfies Meta<typeof Toaster>

export default meta
type Story = StoryObj<typeof meta>

/** The decorator already mounts the app's `Toaster`; buttons only call `toast`. */
export const Toasts: Story = {
  render: (): ReactElement => (
    <div className="flex flex-wrap gap-2">
      <Button variant="soft" onClick={() => toast.success('Збережено')}>
        Успіх
      </Button>
      <Button variant="soft" onClick={() => toast.error('Не вдалося зберегти')}>
        Помилка
      </Button>
      <Button
        variant="soft"
        onClick={() =>
          toast('Запис видалено', { action: { label: 'Скасувати', onClick: () => undefined } })
        }
      >
        З дією
      </Button>
    </div>
  )
}
