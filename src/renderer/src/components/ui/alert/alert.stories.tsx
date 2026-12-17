import type { ReactElement } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription, AlertTitle } from '../alert'

const meta = { title: 'UI/Alert', component: Alert } satisfies Meta<typeof Alert>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  render: (): ReactElement => (
    <Alert className="max-w-xl">
      <Info />
      <AlertTitle>Обкладинку додайте після імпорту</AlertTitle>
      <AlertDescription>Зображень у JSON немає — лише текстові поля й посилання.</AlertDescription>
    </Alert>
  )
}

export const Warn: Story = {
  render: (): ReactElement => (
    <Alert variant="warn" role="status" className="max-w-xl">
      <TriangleAlert />
      <AlertTitle>Невідомі поля пропущено</AlertTitle>
      <AlertDescription>
        <p>«tag» (записи 1, 2) — можливо, «tags»?</p>
        <p>«priority» (запис 3)</p>
      </AlertDescription>
    </Alert>
  )
}

export const Destructive: Story = {
  render: (): ReactElement => (
    <Alert variant="destructive" className="max-w-xl">
      <CircleAlert />
      <AlertTitle>Не вдалося імпортувати</AlertTitle>
      <AlertDescription>Запис 3 → Назва: потрібно заповнити.</AlertDescription>
    </Alert>
  )
}
