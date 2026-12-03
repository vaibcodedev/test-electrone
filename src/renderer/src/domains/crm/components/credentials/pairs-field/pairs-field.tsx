import { type ReactElement } from 'react'
import { Lock, LockOpen, Plus, Trash2 } from 'lucide-react'
import { credentialPairSchema } from '@shared/domain/credentials'
import { limitsOf } from '@/lib/form/limits'
import { Field } from '@/components/common/form/field'
import { IconAction } from '@/components/common/actions/icon-action'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { nextPairKey, type PairRow } from '../../../model/credential-form'

const PAIR_L = limitsOf(credentialPairSchema)

/** «Інше»: free «назва — значення» rows, each can be marked secret (stored encrypted, shown as dots). */
export function PairsField({
  id,
  pairs,
  onChange
}: {
  id: string
  pairs: PairRow[]
  onChange: (pairs: PairRow[]) => void
}): ReactElement {
  const names = pairs.map((p) => p.name.trim().toLowerCase()).filter(Boolean)
  const duplicate = new Set(names).size !== names.length
  const set = (key: number, patch: Partial<PairRow>): void =>
    onChange(pairs.map((p) => (p.key === key ? { ...p, ...patch } : p)))
  return (
    <Field
      label="Поля"
      className="col-span-2"
      error={duplicate ? 'Назви полів мають бути різними' : undefined}
      hint={pairs.length ? undefined : 'Додайте пари «назва — значення»: ID акаунта, PIN, регіон…'}
    >
      <div className="flex flex-col gap-2" data-invalid={duplicate || undefined}>
        {pairs.map((p, i) => (
          <div
            key={p.key}
            className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto_auto] items-center gap-2"
          >
            <Input
              aria-label={`Назва поля ${i + 1}`}
              value={p.name}
              maxLength={PAIR_L.name}
              required
              placeholder="Назва"
              onChange={(e) => set(p.key, { name: e.target.value })}
            />
            <Input
              id={i === 0 ? id : undefined}
              aria-label={`Значення поля ${i + 1}`}
              type={p.secret ? 'password' : 'text'}
              autoComplete="new-password"
              className="font-mono"
              value={p.value}
              maxLength={PAIR_L.value}
              placeholder={p.secret && p.hasValue ? 'Збережено' : 'Значення'}
              onChange={(e) => set(p.key, { value: e.target.value })}
            />
            <IconAction
              type="button"
              label={p.secret ? 'Зробити звичайним полем' : 'Зробити секретним'}
              onClick={() => set(p.key, { secret: !p.secret, hasValue: false })}
            >
              {p.secret ? <Lock /> : <LockOpen />}
            </IconAction>
            <IconAction
              type="button"
              label={`Прибрати поле ${p.name.trim() || i + 1}`}
              className="text-muted-foreground hover:text-destructive"
              onClick={() => onChange(pairs.filter((x) => x.key !== p.key))}
            >
              <Trash2 />
            </IconAction>
          </div>
        ))}
        <Button
          type="button"
          variant="soft"
          size="xs"
          className="w-fit"
          disabled={pairs.length >= 30}
          onClick={() =>
            onChange([
              ...pairs,
              { key: nextPairKey(), name: '', value: '', secret: false, hasValue: false }
            ])
          }
        >
          <Plus /> Поле
        </Button>
      </div>
    </Field>
  )
}
