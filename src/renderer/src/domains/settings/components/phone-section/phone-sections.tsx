import { useId, type ReactElement } from 'react'
import {
  PHONE_SECTION_LABEL,
  PHONE_SECTIONS,
  type PhoneSection
} from '@shared/domain/phone/snapshot'
import { useApiMutation } from '@/api/query'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet
} from '@/components/ui/field'

/** Which sections go to the phone (all by default). Accesses, local projects and files never do. */
export function PhoneSections({ sections }: { sections: PhoneSection[] }): ReactElement {
  const id = useId()
  const save = useApiMutation('phone', 'setSections')
  const toggle = (s: PhoneSection, on: boolean): void => {
    const next = PHONE_SECTIONS.filter((x) => (x === s ? on : sections.includes(x)))
    save.mutate({ sections: next })
  }
  // The card is a div: a <legend> draws itself on the fieldset’s edge, outside the card’s padding.
  return (
    <div className="rounded-xl bg-card px-4 py-3">
      <FieldSet>
        <FieldLegend variant="label">Що бачить телефон</FieldLegend>
        <FieldDescription className="text-caption">
          Лише текст. Доступи й паролі, локальні проєкти, файли й записи з кошика на телефон не
          потрапляють ніколи.
        </FieldDescription>
        <FieldGroup data-slot="checkbox-group" className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {PHONE_SECTIONS.map((s) => (
            <Field key={s} orientation="horizontal">
              <Checkbox
                id={`${id}-${s}`}
                checked={sections.includes(s)}
                disabled={save.isPending}
                onCheckedChange={(on) => toggle(s, on === true)}
              />
              <FieldLabel htmlFor={`${id}-${s}`} className="font-normal">
                {PHONE_SECTION_LABEL[s]}
              </FieldLabel>
            </Field>
          ))}
        </FieldGroup>
      </FieldSet>
    </div>
  )
}
