import { useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import { FileText } from 'lucide-react'
import { type ApplicationDetails, type ApplicationPatch } from '@shared/domain/jobs'
import { templateVersions, versionLabel } from '@shared/domain/freelance'
import { useApi, useApiMutation } from '@/api/query'
import { reportError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/common/form/field'
import { Confirm } from '@/components/common/feedback/confirm'
import { Choice } from '@/components/common/form/choice'

export function CoverTemplatePicker({
  application: a,
  patch
}: {
  application: ApplicationDetails
  patch: (p: ApplicationPatch) => void
}): ReactElement {
  const { data: letters = [] } = useApi('templates', 'list', {
    situation: 'cover_letter',
    purpose: 'jobs'
  })
  const mark = useApiMutation('templates', 'markCopied', {
    silent: true,
    onError: (e) => reportError(e)
  })
  const [selected, setSelected] = useState<string | null>(a.templateId)
  const tpl = letters.find((t) => t.id === selected)
  // Text versions of the chosen letter (translations…): the first unless another is picked; nothing remembered.
  const versions = tpl ? templateVersions(tpl) : []
  const [version, setVersion] = useState(0)
  const text = versions[Math.min(version, versions.length - 1)]?.body ?? ''
  const insert = (): void => {
    if (!tpl) return
    patch({ coverLetter: text, templateId: tpl.id })
    mark.mutate(tpl.id)
    toast.success('Шаблон вставлено — замініть {змінні}')
  }
  // With a letter already written, «Вставити» asks first (Confirm handles the click).
  const button = (
    <Button variant="soft" disabled={!tpl} onClick={a.coverLetter.trim() ? undefined : insert}>
      <FileText /> Вставити
    </Button>
  )
  return (
    // Picking a template changes the record, so it lives in edit mode only.
    <div data-edit-only className="flex items-end gap-2">
      <Field label="Шаблон супровідного листа" className="flex-1">
        <Choice
          value={selected}
          onChange={(v) => {
            setSelected(v)
            setVersion(0)
            patch({ templateId: v })
          }}
          none="Без шаблону"
          placeholder={letters.length ? 'Виберіть шаблон' : 'Шаблонів поки немає'}
          options={letters.map((t) => ({ value: t.id, label: t.title }))}
        />
      </Field>
      {versions.length > 1 && (
        <Field label="Версія" className="w-40 shrink-0">
          <Choice
            value={String(Math.min(version, versions.length - 1))}
            onChange={(v) => setVersion(Number(v ?? 0))}
            options={versions.map((v, i) => ({ value: String(i), label: versionLabel(v.name) }))}
          />
        </Field>
      )}
      {a.coverLetter.trim() ? (
        <Confirm
          title="Замінити текст листа?"
          description="Поточний текст буде замінено шаблоном."
          confirmLabel="Замінити"
          onConfirm={insert}
        >
          {button}
        </Confirm>
      ) : (
        button
      )}
    </div>
  )
}
