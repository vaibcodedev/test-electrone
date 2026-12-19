import { useState, type ReactElement } from 'react'
import { CloudOff } from 'lucide-react'
import { Segmented } from '@/components/common/form/segmented'
import {
  isEditOp,
  PHONE_SECTION_LABEL,
  type PhoneOpInput,
  type PhoneOpType,
  type PhoneSection,
  type PhoneSnapshot
} from '@shared/domain/phone'
import { PROBLEM_TEXT } from '../../lib/outbox-controller'
import { addHref, goBack, recordHref, sectionHref } from '../../lib/route'
import { editKey } from '../../model/edits'
import { FORM_SHORT, FORMS, SECTION_FORMS, type FormContext } from '../../model/forms'
import { EmptyView } from '../empty-view'
import { OpForm } from '../op-form'
import { PaperPanel } from '../paper-panel'
import { ScreenHeader } from '../screen-header'
import { TopBar } from '../top-bar'

/**
 * Adding on the phone: the form of one operation (a new record, a repayment of a debt, a run of a template, a change
 * of a record). Sent, it goes back where it was opened from, where the record waits for Vault. A Vault or a storage
 * that takes no additions yet gets the way to fix it instead of the form.
 */
export function AddScreen({
  section,
  op,
  target,
  snapshot,
  outbox,
  onSubmit
}: {
  section: PhoneSection
  op: PhoneOpType
  /** The record the form is for (a debt, a plan, a template). */
  target?: string
  snapshot: PhoneSnapshot
  /** What waits for Vault: a change of a record waiting there holds the next one back. */
  outbox?: FormContext['outbox']
  onSubmit: (op: PhoneOpInput) => Promise<void>
}): ReactElement {
  const [now] = useState(Date.now)
  const edit = isEditOp(op)
  const back = target
    ? {
        href: recordHref(section, edit ? editKey(op, target) : target),
        label: PHONE_SECTION_LABEL[section]
      }
    : { href: sectionHref(section), label: PHONE_SECTION_LABEL[section] }
  const spec = op === 'checklist.tick' || op === 'card.tick' ? null : FORMS[op]
  // A change is made against the copy it was opened on: a newer copy arriving meanwhile must not become its base
  // (the fields left as they were would then send the older values over the computer's change).
  const [opened] = useState(snapshot)
  const ctx: FormContext = { snapshot: edit ? opened : snapshot, target, now, outbox }
  const accepts = !!snapshot.inbox?.sections.includes(section) && (!edit || !!snapshot.inbox.edits)
  const unavailable = spec?.unavailable?.(ctx) ?? null
  const siblings = target ? [] : SECTION_FORMS[section]
  return (
    <>
      <TopBar back={back} />
      <PaperPanel className="min-h-[calc(100dvh-5rem)]">
        {spec && <ScreenHeader title={spec.title} record />}
        {spec?.subtitle?.(ctx) && (
          <p className="-mt-3 text-body text-muted-foreground">{spec.subtitle(ctx)}</p>
        )}
        {siblings.length > 1 && accepts && (
          <Segmented
            label="Що додати"
            size="touch"
            value={op}
            onChange={(next) => window.location.replace(addHref(next))}
            options={siblings.map((o) => ({ value: o, label: FORM_SHORT[o] ?? FORMS[o].title }))}
          />
        )}
        {!accepts || !spec ? (
          <EmptyView
            icon={CloudOff}
            title={
              edit ? 'Змінювати з телефона поки не можна' : 'Додавати з телефона поки не можна'
            }
            hint={PROBLEM_TEXT.unsupported}
          />
        ) : unavailable ? (
          <EmptyView
            icon={CloudOff}
            title={edit ? 'Зараз не змінити' : 'Тут нічого додати'}
            hint={unavailable}
          />
        ) : (
          <OpForm
            key={`${op}/${target ?? ''}`}
            spec={spec}
            ctx={ctx}
            onSubmit={async (input) => {
              await onSubmit(input)
              goBack(back.href)
            }}
          />
        )}
      </PaperPanel>
    </>
  )
}
