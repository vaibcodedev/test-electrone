import type { ReactElement } from 'react'
import { ScrollText } from 'lucide-react'
import { api } from '@/api/client'
import { Button } from '@/components/ui/button'

export function LogsButton(): ReactElement {
  return (
    <Button variant="subtle" className="self-start" onClick={() => void api.settings.openLogs()}>
      <ScrollText /> Відкрити журнал помилок
    </Button>
  )
}
