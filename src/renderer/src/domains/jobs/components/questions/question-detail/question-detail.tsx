import { useMemo, type ReactElement } from 'react'
import { type InterviewQuestion, type QuestionPatch } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { ChoiceChip } from '@/components/common/record/choice-chip'
import { PropertyRow } from '@/components/common/record/property-row'
import { Combobox } from '@/components/common/form/combobox'
import { MarkdownField } from '@/components/common/editor/markdown'
import { DIFFICULTY_LABEL, LANG_LABEL } from '../../../model/labels'
import { QuestionCategoryPicker } from '../question-category'
import { ApplicationCombobox } from '../../application-combobox'
import { CompanyCombobox } from '../../company-combobox'
import { toForm, type Form } from '../../../model/question-form'
import { ReviewBadge } from '../review-badge'
import { ReviewStats } from '../review-stats'
import { QuestionText } from '../question-text'
import { QUESTION_L } from '../../../model/limits'

export function QuestionDetail({
  question,
  topics,
  onClose
}: {
  question: InterviewQuestion
  topics: string[]
  onClose: () => void
}): ReactElement {
  const update = useApiMutation('jobs', 'updateQuestion')
  const remove = useApiMutation('jobs', 'removeQuestion', {
    successMessage: 'Питання переміщено в кошик'
  })
  const initial = useMemo(() => toForm(question), [question])
  const [form, setForm] = useAutosave<Form>(initial, (next) => {
    if (!next.question.trim()) return
    update.mutate({ id: question.id, patch: next as QuestionPatch })
  })
  const set = <K extends keyof Form>(key: K, value: Form[K]): void =>
    setForm({ ...form, [key]: value })
  const entity = { type: 'question' as const, id: question.id }

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(question.id)}
      headerExtra={<ReviewBadge question={question} />}
      // Always editable (saveModel 'auto'): the fields themselves say what is empty.
      emptyHint={false}
      aside={
        <EntityAside
          entity={entity}
          tags={question.tags}
          onTagsChange={(tagIds) => update.mutate({ id: question.id, patch: { tagIds } })}
          createdAt={question.createdAt}
          updatedAt={question.updatedAt}
          files={false}
        >
          <ReviewStats question={question} />
        </EntityAside>
      }
    >
      <div className="flex flex-col gap-5">
        <QuestionText value={form.question} onChange={(v) => set('question', v)} />
        {/* Layout B: the properties as chips under the question, the answer at full width under them. */}
        <PropertyRow>
          <QuestionCategoryPicker value={form.category} onChange={(c) => set('category', c)} />
          <Combobox
            chip="Тема"
            value={form.topic || null}
            // The current topic too: a just-created one isn't in `topics` until the refetch.
            options={[...new Set([...topics, form.topic].filter(Boolean))].map((t) => ({
              value: t,
              label: t
            }))}
            onChange={(v) => set('topic', v ?? '')}
            creatable
            onCreate={(t) => set('topic', t)}
            clearable
            clearLabel="Без теми"
            placeholder="Виберіть або введіть тему"
            searchPlaceholder="Знайти або створити…"
            emptyText="Тем поки немає"
            maxLength={QUESTION_L.topic}
          />
          <ChoiceChip<Form['lang']>
            label="Мова відповіді"
            value={form.lang}
            onChange={(v) => set('lang', v)}
            options={(['ru', 'uk', 'en'] as const).map((l) => ({ value: l, label: LANG_LABEL[l] }))}
          />
          <ChoiceChip
            label="Складність"
            value={String(form.difficulty)}
            onChange={(v) => set('difficulty', Number(v))}
            options={(['1', '2', '3'] as const).map((d) => ({
              value: d,
              label: DIFFICULTY_LABEL[Number(d)]
            }))}
          />
          <CompanyCombobox
            chip="Питали в компанії"
            value={{ companyId: form.companyId, companyName: '' }}
            onChange={({ companyId }) => set('companyId', companyId)}
            allowText={false}
            showLink={false}
          />
          <ApplicationCombobox
            chip="На співбесіді за вакансією"
            value={form.applicationId}
            onChange={(id) => set('applicationId', id)}
          />
        </PropertyRow>
        <MarkdownField
          label="Моя найкраща відповідь"
          value={form.answer}
          onChange={(v) => set('answer', v)}
          placeholder="Структура: суть → приклад із досвіду → результат. Можна англійською."
          maxLength={QUESTION_L.answer}
        />
      </div>
    </DetailPane>
  )
}
