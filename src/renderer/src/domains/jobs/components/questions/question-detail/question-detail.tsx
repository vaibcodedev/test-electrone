import { useMemo, type ReactElement } from 'react'
import { type InterviewQuestion, type QuestionPatch } from '@shared/domain/jobs'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { Field } from '@/components/common/form/field'
import { FieldRow } from '@/components/common/form/field-row'
import { Segmented } from '@/components/common/form/segmented'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { Combobox } from '@/components/common/form/combobox'
import { MarkdownField } from '@/components/common/editor/markdown'
import { EditHintText } from '@/components/common/record/detail-mode'
import { DIFFICULTY_LABEL, LANG_LABEL } from '../../../model/labels'
import { QuestionCategoryPicker } from '../question-category'
import { ApplicationCombobox } from '../../application-combobox'
import { CompanyCombobox } from '../../company-combobox'
import { toForm, type Form } from '../../../model/question-form'
import { ReviewBadge } from '../review-badge'
import { ReviewStats } from '../review-stats'
import { QuestionText } from '../question-text'
import { QUESTION_L } from '../../../model/limits'
import { LangDifficultyRow } from '../lang-difficulty-row'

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
      emptyHint={
        <>
          Відповіді ще немає. <EditHintText action="дописати" />
        </>
      }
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
        <FieldRow>
          <Field label="Категорія">
            <QuestionCategoryPicker value={form.category} onChange={(c) => set('category', c)} />
          </Field>
          <Field label="Тема">
            <Combobox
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
          </Field>
        </FieldRow>
        <LangDifficultyRow>
          <Field label="Мова відповіді" className="w-auto">
            <Segmented
              size="sm"
              className="w-fit!"
              value={form.lang}
              onChange={(v) => set('lang', v)}
              options={(['ru', 'uk', 'en'] as const).map((l) => ({
                value: l,
                label: LANG_LABEL[l]
              }))}
            />
          </Field>
          <Field label="Складність" className="w-auto">
            <Segmented
              size="sm"
              className="w-fit!"
              value={String(form.difficulty) as '1' | '2' | '3'}
              onChange={(v) => set('difficulty', Number(v))}
              options={(['1', '2', '3'] as const).map((d) => ({
                value: d,
                label: DIFFICULTY_LABEL[Number(d)]
              }))}
            />
          </Field>
        </LangDifficultyRow>
        <MarkdownField
          label="Моя найкраща відповідь"
          value={form.answer}
          onChange={(v) => set('answer', v)}
          placeholder="Структура: суть → приклад із досвіду → результат. Можна англійською."
          maxLength={QUESTION_L.answer}
        />
        <FieldRow>
          <Field label="Питали в компанії">
            <CompanyCombobox
              value={{ companyId: form.companyId, companyName: '' }}
              onChange={({ companyId }) => set('companyId', companyId)}
              allowText={false}
              showLink={false}
            />
          </Field>
          <Field label="На співбесіді за вакансією">
            <ApplicationCombobox
              value={form.applicationId}
              onChange={(id) => set('applicationId', id)}
            />
          </Field>
        </FieldRow>
      </div>
    </DetailPane>
  )
}
