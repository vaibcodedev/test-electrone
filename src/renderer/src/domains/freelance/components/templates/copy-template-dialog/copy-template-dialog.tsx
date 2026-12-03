import { type ReactElement } from 'react'
import { templateVersions } from '@shared/domain/freelance'
import { useApiMutation } from '@/api/query'
import { copyText } from '@/components/common/actions/copy-text'
import { TemplateFillDialog } from '../template-fill-dialog'
import { firstWithText, type CopySource } from '../../../model/copy-source'

/** «Скопіювати шаблон»: the gaps filled in, then the text goes to the clipboard and counts as copied. */
export function CopyTemplateDialog({
  template,
  version = 0,
  open,
  onOpenChange
}: {
  template: CopySource
  /** Version to start on (the dialog switches between all of them). */
  version?: number
  open: boolean
  onOpenChange: (open: boolean) => void
}): ReactElement {
  const markCopied = useApiMutation('templates', 'markCopied')
  return (
    <TemplateFillDialog
      open={open}
      onOpenChange={onOpenChange}
      heading="Скопіювати шаблон"
      title={template.title}
      body={template.body}
      versions={templateVersions(template)}
      initialVersion={firstWithText(template, version)}
      submitLabel="Скопіювати текст"
      onSubmit={async (filled) => {
        if (!(await copyText(filled, 'Шаблон скопійовано'))) return
        markCopied.mutate(template.id)
        onOpenChange(false)
      }}
    />
  )
}
