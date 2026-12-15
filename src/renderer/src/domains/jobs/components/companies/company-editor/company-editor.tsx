import { type ReactElement } from 'react'
import {
  COMPANY_SIZE_LABEL,
  COMPANY_SIZES,
  companySizeOf,
  type Company,
  type CompanyPatch
} from '@shared/domain/jobs'
import { useApiMutation, useInfiniteApi } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { InlineTitle } from '@/components/common/record/inline-title'
import { LinkInput } from '@/components/common/form/link-input'
import { MarkdownField } from '@/components/common/editor/markdown'
import { TextField } from '@/components/common/form/text-field'
import { StarRating } from '@/components/common/form/star-rating'
import { BucketField } from '@/components/common/form/bucket-field'
import { AskedQuestions } from '../../questions/asked-questions'
import { CompanyApplications } from '../company-applications'
import { COMPANY_L } from '../../../model/limits'

export function CompanyEditor({
  company: c,
  onClose
}: {
  company: Company
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('jobs', 'updateCompany')
  const remove = useApiMutation('jobs', 'removeCompany', {
    successMessage: 'Компанію переміщено в кошик'
  })
  // Paged like «Вакансії в компанії»: a company can collect hundreds of questions.
  const questions = useInfiniteApi('jobs', 'questions', { companyId: c.id }, 30)
  const patch = (p: CompanyPatch): void => update.mutate({ id: c.id, patch: p })
  const [name, setName] = useAutosave(c.name, (v) => v.trim() && patch({ name: v.trim() }))
  const [contacts, setContacts] = useAutosave(c.contacts, (contacts) => patch({ contacts }))
  const [notes, setNotes] = useAutosave(c.notes, (notes) => patch({ notes }))

  return (
    <DetailPane
      entity={{ type: 'company', id: c.id }}
      onClose={onClose}
      onDelete={() => remove.mutate(c.id)}
      // Vacancies and questions go below the empty hint: it belongs right under the name.
      footer={
        <>
          <Separator className="my-6" />
          <CompanyApplications companyId={c.id} />
          <AskedQuestions
            questions={questions.items}
            more={questions}
            companyId={c.id}
            title="Питання, які тут ставили"
          />
        </>
      }
      aside={
        <EntityAside
          entity={{ type: 'company', id: c.id }}
          tags={c.tags}
          onTagsChange={(tagIds) => patch({ tagIds })}
          createdAt={c.createdAt}
          updatedAt={c.updatedAt}
        >
          <Field label="Моє враження">
            <StarRating
              value={c.rating}
              onChange={(rating) => patch({ rating })}
              label="Моє враження"
            />
          </Field>
        </EntityAside>
      }
    >
      <InlineTitle
        value={name}
        onChange={setName}
        placeholder="Назва компанії"
        maxLength={COMPANY_L.name}
      />
      {/* Two columns only from 28rem of the editor: narrower, two columns cut the site to «https://ac…». */}
      <div className="@container mt-5">
        <FieldRow className="grid-cols-1 @md:grid-cols-2">
          <Field label="Сайт">
            <LinkInput value={c.website} onSave={(website) => patch({ website })} />
          </Field>
          <Field label="Відгуки працівників">
            <LinkInput
              value={c.reviewsUrl}
              onSave={(reviewsUrl) => patch({ reviewsUrl })}
              placeholder="Сторінка на DOU або Glassdoor"
            />
          </Field>
          <TextField
            label="Стек"
            value={c.stack}
            onSave={(stack) => patch({ stack })}
            placeholder="Напр.: React, Node.js, AWS"
            className="@md:col-span-2"
            maxLength={COMPANY_L.stack}
          />
          <BucketField
            id={`company-size-${c.id}`}
            label="Розмір"
            value={c.size}
            buckets={COMPANY_SIZES}
            labels={COMPANY_SIZE_LABEL}
            bucketOf={companySizeOf}
            placeholder="Скільки людей"
            onChange={(size) => patch({ size })}
          />
          <TextField
            label="Локація"
            value={c.location}
            onSave={(location) => patch({ location })}
            placeholder="Напр.: Київ, віддалено"
            maxLength={COMPANY_L.location}
          />
        </FieldRow>
      </div>
      <Field
        label="Контакти HR і команди"
        className="mt-4"
        count={{ length: contacts.length, max: COMPANY_L.contacts }}
      >
        <Textarea
          value={contacts}
          onChange={(e) => setContacts(e.target.value)}
          placeholder="Ім’я рекрутера, Telegram, LinkedIn"
          className="min-h-16"
          maxLength={COMPANY_L.contacts}
        />
      </Field>
      <MarkdownField
        label="Нотатки"
        value={notes}
        onChange={setNotes}
        placeholder="Процес найму, враження, що питають…"
        className="mt-4"
        minHeight="120px"
        maxLength={COMPANY_L.notes}
      />
    </DetailPane>
  )
}
