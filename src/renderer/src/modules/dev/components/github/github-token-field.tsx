import { useRef, useState, type ReactElement } from 'react'
import { KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { useApiMutation } from '@/api/query'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'
import { Field } from '@/components/common/form/field'
import { cn } from '@/lib/utils'

/**
 * Token field — saves it encrypted with the OS keychain. `submitVariant="subtle"` in Settings: «Підключити» is
 * the main action of /dev/github, but not of the settings screen, which has no single main action.
 */
export function GithubTokenField({
  compact,
  submitVariant = 'lime'
}: {
  compact?: boolean
  submitVariant?: 'lime' | 'subtle'
}): ReactElement {
  const [token, setToken] = useState('')
  const [missing, setMissing] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const save = useApiMutation('github', 'setToken', {
    onSuccess: (s) => {
      if (s.connected) toast.success(`GitHub підключено: ${s.login}`)
      else toast.error(s.error ?? 'Токен не підійшов')
      setToken('')
    }
  })
  const submit = (): void => {
    // A second Enter while the first check is running would save twice and toast twice.
    if (save.isPending) return
    // Not a disabled button: an empty field says why at the field instead.
    if (!token.trim()) {
      setMissing(true)
      inputRef.current?.focus()
      return
    }
    save.mutate({ token: token.trim() })
  }
  return (
    <Field
      label="Токен GitHub"
      htmlFor="github-token"
      hint="Зберігається зашифрованим ключем Windows і використовується лише для читання."
      error={missing ? 'Вставте токен із GitHub' : undefined}
    >
      <div className="flex items-center gap-2">
        {/* bg-card: the field sits on a surface card, so it needs its own fill to read as an input. */}
        <InputGroup className={cn('flex-1 bg-card', compact && 'h-9')}>
          <InputGroupAddon>
            <KeyRound />
          </InputGroupAddon>
          <InputGroupInput
            id="github-token"
            ref={inputRef}
            type="password"
            autoComplete="off"
            value={token}
            aria-invalid={missing || undefined}
            // Field gives the message under the control these ids (`${htmlFor}-error` / `-hint`).
            aria-describedby={missing ? 'github-token-error' : 'github-token-hint'}
            onChange={(e) => {
              setToken(e.target.value)
              setMissing(false)
            }}
            placeholder="Вставте токен github_pat_…"
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </InputGroup>
        <Button variant={submitVariant} disabled={save.isPending} onClick={submit}>
          Підключити
        </Button>
      </div>
    </Field>
  )
}
