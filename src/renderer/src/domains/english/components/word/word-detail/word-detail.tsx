import { useId, useMemo, type ReactElement } from 'react'
import type { Word, WordPatch } from '@shared/domain/english'
import { useApiMutation } from '@/api/query'
import { useAutosave } from '@/hooks/form/use-autosave'
import { DetailPane } from '@/components/common/record/detail-pane'
import { EntityAside } from '@/components/common/record/entity-aside'
import { InlineTitle } from '@/components/common/record/inline-title'
import { Field } from '@/components/common/form/field'
import { EditHintText } from '@/components/common/record/detail-mode'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { STAGE_BADGE, STAGE_LABEL_ONE } from '../../../model/labels'
import { SpeakButton } from '../../speak-button'
import { WORD_LIMITS, type WordForm, toWordForm } from '../../../model/word-form'
import { Repetition } from '../repetition'
import { TermError } from '../term-error'
import { RuleFields } from '../rule-fields'
import { WordFields } from '../word-fields'

export function WordDetail({ word, onClose }: { word: Word; onClose: () => void }): ReactElement {
  const update = useApiMutation('english', 'update')
  const remove = useApiMutation('english', 'remove', {
    successMessage: 'Слово переміщено в кошик',
    trashUndo: 'word'
  })
  const initial = useMemo(() => toWordForm(word), [word])
  const [form, setForm] = useAutosave<WordForm>(initial, (next) => {
    // An emptied term is not saved, but the other fields are: closing the pane must not lose them.
    const { term, ...rest } = next
    update.mutate({ id: word.id, patch: (term.trim() ? next : rest) as WordPatch })
  })
  const set = <K extends keyof WordForm>(key: K, value: WordForm[K]): void =>
    setForm({ ...form, [key]: value })
  const entity = { type: 'word' as const, id: word.id }
  const id = useId()
  const rule = word.kind === 'rule'

  return (
    <DetailPane
      entity={entity}
      onClose={onClose}
      onDelete={() => remove.mutate(word.id)}
      headerExtra={
        <>
          {!rule && <SpeakButton text={form.term} />}
          <Badge variant={STAGE_BADGE[word.stage]}>{STAGE_LABEL_ONE[word.stage]}</Badge>
        </>
      }
      emptyHint={
        <>
          {rule ? 'Правила й прикладів поки немає.' : 'Перекладу й прикладу поки немає.'}{' '}
          <EditHintText />
        </>
      }
      aside={
        <EntityAside
          entity={entity}
          tags={word.tags}
          onTagsChange={(tagIds) => update.mutate({ id: word.id, patch: { tagIds } })}
          createdAt={word.createdAt}
          updatedAt={word.updatedAt}
          files={false}
        >
          <Repetition word={word} />
        </EntityAside>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <InlineTitle
            value={form.term}
            onChange={(v) => set('term', v)}
            placeholder="Слово"
            maxLength={WORD_LIMITS.term}
            invalid={!form.term.trim()}
            describedBy={form.term.trim() ? undefined : `${id}-term-error`}
          />
          <TermError id={`${id}-term-error`} empty={!form.term.trim()} />
        </div>
        {rule ? (
          <RuleFields id={id} form={form} set={set} />
        ) : (
          <WordFields id={id} form={form} set={set} />
        )}
        <Field label="Нотатки" count={{ length: form.notes.length, max: WORD_LIMITS.notes }}>
          <Textarea
            value={form.notes}
            maxLength={WORD_LIMITS.notes}
            onChange={(e) => set('notes', e.target.value)}
            placeholder={rule ? 'Винятки, типові помилки' : 'Синоніми, нюанси вживання'}
          />
        </Field>
      </div>
    </DetailPane>
  )
}
