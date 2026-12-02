import { useState, type ReactElement } from 'react'
import { RefreshCw } from 'lucide-react'
import type { CaptureInfo } from '@shared/domain/dev'
import { useApiMutation } from '@/api/query'
import { CopyButton } from '@/components/common/actions/copy-button'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Confirm } from '@/components/common/feedback/confirm'

/** The old way, kept as a fallback: key and port pasted into the extension's settings by hand. */
export function ExtensionManualKey({ info }: { info: CaptureInfo }): ReactElement {
  const [open, setOpen] = useState(false)
  const regenerate = useApiMutation('capture', 'regenerateKey', {
    successMessage: 'Новий ключ створено — під’єднайте розширення знову'
  })
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col gap-2">
      <CollapsibleTrigger asChild>
        <Button variant="link" className="self-start text-caption">
          {open ? 'Сховати ключ' : 'Ввести ключ вручну'}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-2">
        <p className="text-caption text-muted-foreground">
          Запасний спосіб, якщо розширення не під’єднується саме: у його налаштуваннях вставте порт{' '}
          {info.port} і цей ключ.
        </p>
        <InputGroup className="bg-card">
          <InputGroupAddon>Ключ</InputGroupAddon>
          <InputGroupInput
            readOnly
            value={info.token}
            aria-label="Ключ розширення"
            className="font-mono text-caption"
          />
          <InputGroupAddon align="inline-end">
            <CopyButton text={info.token} variant="ghost" size="xs" />
            {/* A new key breaks the link with every extension already set up: ask first. */}
            <Confirm
              title="Створити новий ключ?"
              description="Усі розширення перестануть зберігати, доки ви не під’єднаєте їх знову або не вставите новий ключ."
              confirmLabel="Створити ключ"
              tone="default"
              onConfirm={() => regenerate.mutate(undefined)}
            >
              <IconAction label="Створити новий ключ">
                <RefreshCw />
              </IconAction>
            </Confirm>
          </InputGroupAddon>
        </InputGroup>
      </CollapsibleContent>
    </Collapsible>
  )
}
