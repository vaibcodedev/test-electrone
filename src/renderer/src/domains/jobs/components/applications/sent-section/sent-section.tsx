import { type ReactElement } from 'react'
import { type ApplicationDetails, type ApplicationPatch } from '@shared/domain/jobs'
import { useApi } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '@/components/common/form/field'
import { SectionLabel } from '@/components/common/data/section-label'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { MarkdownField } from '@/components/common/editor/markdown'
import { Choice } from '@/components/common/form/choice'
import { CoverTemplatePicker } from '../cover-template-picker'
import { APPLICATION_L } from '../../../model/limits'

/** «Що надіслано»: resume version, cover letter (template or text) and the recruiter contact. */
export function SentSection({
  application: a,
  patch
}: {
  application: ApplicationDetails
  patch: (p: ApplicationPatch) => void
}): ReactElement {
  const readOnly = useReadOnly()
  const { data: resumes = [] } = useApi('jobs', 'resumes')
  const [cover, setCover] = useAutosave(a.coverLetter, (v) => patch({ coverLetter: v }))
  const [contact, setContact] = useAutosave(a.contact, (v) => patch({ contact: v }))
  const resume = resumes.find((r) => r.id === a.resumeId)
  return (
    <section className="flex flex-col gap-4">
      <SectionLabel>Що надіслано</SectionLabel>
      <Field label="Версія резюме">
        {/* View mode: the version's name as text — the Select's «Не вказано» kept an empty field visible. */}
        {readOnly ? (
          resume ? (
            <span className="text-body">
              {resume.title}
              {resume.isCurrent ? ' (поточна)' : ''}
            </span>
          ) : (
            <span data-empty />
          )
        ) : (
          <Choice
            value={a.resumeId}
            onChange={(resumeId) => patch({ resumeId })}
            none="Не вказано"
            placeholder={
              resumes.length ? 'Виберіть версію' : 'Завантажте резюме в розділі «Резюме»'
            }
            options={resumes.map((r) => ({
              value: r.id,
              label: `${r.title}${r.isCurrent ? ' (поточна)' : ''}`
            }))}
          />
        )}
      </Field>
      <CoverTemplatePicker key={a.id} application={a} patch={patch} />
      <MarkdownField
        label="Супровідний лист"
        value={cover}
        onChange={setCover}
        placeholder="Текст супровідного листа…"
        minHeight="160px"
        maxLength={APPLICATION_L.coverLetter}
      />
      <Field
        label="Контакт (рекрутер, HR)"
        count={{ length: contact.length, max: APPLICATION_L.contact }}
      >
        <Textarea
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Ім’я, Telegram, LinkedIn, email"
          className="min-h-12"
          maxLength={APPLICATION_L.contact}
        />
      </Field>
    </section>
  )
}
