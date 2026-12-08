import { useId, useState, type ReactElement } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { normalizeLinkUrl } from '@shared/url'
import type { BookmarkFromUrlResult } from '@shared/domain/bookmarks'
import { useApiMutation } from '@/api/query'
import { DisabledHint } from '@/components/common/form/disabled-hint'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { Spinner } from '@/components/ui/spinner'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput
} from '@/components/ui/input-group'

const NOT_A_LINK =
  'Потрібне посилання на сайт — з http:// або https://, або просто адреса на кшталт site.com.'

/**
 * «Вставте посилання…» above the bookmarks: Enter or «+» saves it (a pasted link is only put into the field: an accidental paste must not create a bookmark). Saved already —
 * «Вже збережено» with «Відкрити», nothing is doubled. The title is the host until the site's own arrives.
 */
export function NewLinkInput({ onOpen }: { onOpen: (id: string) => void }): ReactElement {
  const [text, setText] = useState('')
  const [touched, setTouched] = useState(false)
  const hintId = useId()
  const create = useApiMutation('bookmarks', 'createFromUrl', {
    openInEdit: false,
    onSuccess: ({ bookmark, existing }: BookmarkFromUrlResult) => {
      const open = { action: { label: 'Відкрити', onClick: () => onOpen(bookmark.id) } }
      if (existing) toast.info('Вже збережено', { ...open, description: bookmark.title })
      else toast.success('Закладку додано', open)
    }
  })
  const { attach, reason, submit } = useFormGate(true, create.isPending)
  const invalid = !!text.trim() && !normalizeLinkUrl(text)
  const showError = invalid && touched

  const save = (url: string): void => {
    if (create.isPending) return
    // Cleared only after the server took it: a refused link stays for fixing.
    create.mutate({ url: url.trim() }, { onSuccess: () => setText('') })
  }
  return (
    <form
      ref={attach}
      className="flex flex-col gap-1.5"
      onSubmit={(e) => {
        setTouched(true)
        // Not a link: nothing goes to the server, the field says why (the gate sees aria-invalid a render later).
        submit(e, () => {
          if (!invalid) save(text)
        })
      }}
    >
      <InputGroup className="h-11">
        {/* data-page-new: no lime header button here, so `N` puts the caret in this field. */}
        <InputGroupInput
          data-page-new
          data-new-link
          required
          type="text"
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          aria-label="Посилання на сайт"
          aria-invalid={showError || undefined}
          aria-describedby={showError ? hintId : undefined}
          value={text}
          maxLength={2048}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setTouched(!!text.trim())}
          onKeyDown={(e) => {
            // The button is disabled for a non-link, so the form never submits: Enter only says why.
            if (e.key === 'Enter' && invalid) {
              e.preventDefault()
              setTouched(true)
            }
          }}
          placeholder="Вставте посилання…"
          className="pl-4 text-body"
        />
        <InputGroupAddon align="inline-end">
          <DisabledHint reason={invalid ? NOT_A_LINK : reason} label="Додати закладку">
            <InputGroupButton
              type="submit"
              size="icon-sm"
              variant="default"
              className="rounded-full"
              disabled={!!reason || invalid || create.isPending}
              aria-label="Додати закладку"
            >
              {create.isPending ? <Spinner /> : <Plus />}
            </InputGroupButton>
          </DisabledHint>
        </InputGroupAddon>
      </InputGroup>
      {showError && (
        <p id={hintId} className="px-4 text-caption text-destructive">
          {NOT_A_LINK}
        </p>
      )}
    </form>
  )
}
