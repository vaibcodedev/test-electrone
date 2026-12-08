import { useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { applicationInputSchema, type Application } from '@shared/domain/jobs'
import { isLikelyUrl, limitsOf, requiredOf, URL_ERROR } from '@/lib/form/limits'
import { normalizeUrl } from '@/lib/platform/open-url'
import { useApi, useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Field } from '@/components/common/form/field'
import { Choice } from '@/components/common/form/choice'
import { SubmitButton } from '@/components/common/form/submit-button'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { useResetOnOpen } from '@/hooks/form/use-open-session'
import { CompanyCombobox, type CompanyValue } from '../../company-combobox'

const LIMITS = limitsOf(applicationInputSchema)

const REQUIRED = requiredOf(applicationInputSchema)

export function NewApplicationButton({
  onCreated,
  variant = 'lime',
  label = 'Вакансія'
}: {
  label?: string
  onCreated: (a: Application) => void
  variant?: 'lime' | 'soft'
}): ReactElement {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [company, setCompany] = useState<CompanyValue>({ companyId: null, companyName: '' })
  const [boardId, setBoardId] = useState<string | null>(null)
  const [url, setUrl] = useState('')
  // Every opening starts empty, also after Esc or a click outside (reset on opening, not on closing).
  useResetOnOpen(open, () => {
    setTitle('')
    setCompany({ companyId: null, companyName: '' })
    setBoardId(null)
    setUrl('')
  })
  const { data: boards = [] } = useApi('jobs', 'boards', undefined, { enabled: open })
  const create = useApiMutation('jobs', 'create', {
    onSuccess: (a) => {
      setOpen(false)
      onCreated(a)
    }
  })
  const submit = (): void => {
    if (!title.trim() || create.isPending) return
    create.mutate({
      title: title.trim(),
      ...company,
      boardId,
      url: url.trim() ? normalizeUrl(url.trim()) : ''
    })
  }
  // «Посада» is required, a bad link is an error: the button is off and Enter adds nothing (useFormGate).
  const { attach, reason, submit: gate } = useFormGate(open, create.isPending)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant={variant}>
          <Plus /> {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-105 rounded-2xl p-4">
        <form ref={attach} className="flex flex-col gap-3" onSubmit={(e) => gate(e, submit)}>
          <Field label="Посада" htmlFor="new-application-title" required={REQUIRED.title}>
            <Input
              id="new-application-title"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Напр.: Middle Frontend Developer"
              maxLength={LIMITS.title}
            />
          </Field>
          <Field label="Компанія">
            <CompanyCombobox value={company} onChange={setCompany} showLink={false} />
          </Field>
          <Field label="Сайт">
            <Choice
              value={boardId}
              onChange={setBoardId}
              none="Не вказано"
              options={boards.map((b) => ({ value: b.id, label: b.name }))}
            />
          </Field>
          <Field label="Посилання" error={isLikelyUrl(url) ? undefined : URL_ERROR}>
            <Input
              type="url"
              inputMode="url"
              spellCheck={false}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              maxLength={LIMITS.url}
              aria-invalid={!isLikelyUrl(url) || undefined}
            />
          </Field>
          <SubmitButton variant="lime" reason={reason} pending={create.isPending}>
            Додати й відкрити
          </SubmitButton>
          <p className="text-caption text-muted-foreground">
            {title.trim()
              ? 'Статус «Надіслано» і сьогоднішня дата — сайт одразу зарахується в денну норму.'
              : 'Вкажіть посаду, щоб додати'}
          </p>
        </form>
      </PopoverContent>
    </Popover>
  )
}
