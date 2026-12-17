import { type ReactElement } from 'react'
import {
  COMPANY_SIZE_LABEL,
  COMPANY_SIZES,
  companySizeOf,
  type Company,
  type CompanyPatch
} from '@shared/domain/jobs'
import { useApiMutation, useInfiniteApi } from '@/api/query'
import { Separator } from '@/components/ui/separator'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { OptionalFields } from '@/components/common/record/optional-fields'
import { PropChip } from '@/components/common/record/prop-chip'
import { PropertyRow } from '@/components/common/record/property-row'
import { LinkInput } from '@/components/common/form/link-input'
import {
  AutoMarkdown,
  AutoTitle,
  EditorStack,
  TextareaBlock
} from '@/components/common/editor/autosave'
import { StarRating } from '@/components/common/form/star-rating'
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

  return (
    <DetailPane
      entity={{ type: 'company', id: c.id }}
      onClose={onClose}
      onDelete={() => remove.mutate(c.id)}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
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
        />
      }
    >
      <EditorStack>
        <AutoTitle
          value={c.name}
          onSave={(name) => patch({ name })}
          placeholder="Назва компанії"
          maxLength={COMPANY_L.name}
        />
        {/* Layout B: the facts as chips under the name, the notes at full width, the empty extras folded. */}
        <PropertyRow>
          <ChoiceChip<string>
            label="Розмір"
            value={c.size}
            empty=""
            onChange={(size) => patch({ size: size as CompanyPatch['size'] })}
            options={[
              { value: '', label: 'Не вказано' },
              ...COMPANY_SIZES.map((sz) => ({
                value: sz as string,
                label: COMPANY_SIZE_LABEL[sz]
              })),
              // An old free text that is no bucket stays the value until a bucket replaces it.
              ...(c.size && !companySizeOf(c.size) ? [{ value: c.size, label: c.size }] : [])
            ]}
          />
          <PropChip
            label="Локація"
            value={c.location}
            onSave={(location) => patch({ location })}
            placeholder="Напр.: Київ, віддалено"
            maxLength={COMPANY_L.location}
          />
          <PropChip
            label="Стек"
            value={c.stack}
            onSave={(stack) => patch({ stack })}
            placeholder="Напр.: React, Node.js, AWS"
            maxLength={COMPANY_L.stack}
          />
          {/* «Моє враження»: the stars sit in the row like the other facts. */}
          <span className="inline-flex items-center gap-2 px-1">
            <span className="text-body text-muted-foreground">Враження</span>
            <StarRating
              value={c.rating}
              onChange={(rating) => patch({ rating })}
              label="Моє враження"
            />
          </span>
        </PropertyRow>
        <AutoMarkdown
          label="Нотатки"
          value={c.notes}
          onSave={(notes) => patch({ notes })}
          placeholder="Процес найму, враження, що питають…"
          minHeight="160px"
          maxLength={COMPANY_L.notes}
        />
        <OptionalFields
          fields={[
            {
              id: 'website',
              label: 'Сайт',
              filled: !!c.website,
              content: (
                <LinkInput
                  label="Сайт"
                  value={c.website}
                  onSave={(website) => patch({ website })}
                />
              )
            },
            {
              id: 'reviews',
              label: 'Відгуки працівників',
              filled: !!c.reviewsUrl,
              content: (
                <LinkInput
                  label="Відгуки працівників"
                  value={c.reviewsUrl}
                  onSave={(reviewsUrl) => patch({ reviewsUrl })}
                  placeholder="Сторінка на DOU або Glassdoor"
                />
              )
            },
            {
              id: 'contacts',
              label: 'Контакти HR і команди',
              filled: !!c.contacts,
              content: (
                <TextareaBlock
                  label="Контакти HR і команди"
                  value={c.contacts}
                  onSave={(contacts) => patch({ contacts })}
                  placeholder="Ім’я рекрутера, Telegram, LinkedIn"
                  maxLength={COMPANY_L.contacts}
                />
              )
            }
          ]}
        />
      </EditorStack>
    </DetailPane>
  )
}
