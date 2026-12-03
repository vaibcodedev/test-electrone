import { useState, type ReactElement } from 'react'
import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { type CopySource } from '../../../model/copy-source'
import { CopyTemplateDialog } from '../copy-template-dialog'

/**
 * «Скопіювати»: asks for the {variables}, shows the filled text and copies it. Soft, not lime: the page's
 * one lime action is «+ Шаблон» in the header. A plain button opens the dialog (no DialogTrigger asChild:
 * it would replace the button's data-slot).
 */
export function CopyTemplateButton({
  template,
  version
}: {
  template: CopySource
  /** The version shown in the record: the dialog starts on it. */
  version: number
}): ReactElement {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="soft" size="sm" onClick={() => setOpen(true)}>
        <Copy /> Скопіювати
      </Button>
      <CopyTemplateDialog
        template={template}
        version={version}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  )
}
