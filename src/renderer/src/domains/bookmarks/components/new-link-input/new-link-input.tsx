import { memo, useId, useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import { normalizeLinkUrl } from '@shared/url'
import type { BookmarkFromUrlResult } from '@shared/domain/bookmarks'
import { useApiMutation } from '@/api/query'
import { useFormGate } from '@/hooks/form/use-form-gate'
import { QuickAdd } from '@/components/common/record/quick-add'

const NOT_A_LINK =
  'Потрібне посилання на сайт — з http:// або https://, або просто адреса на кшталт site.com.'

/**
 * «Вставте посилання…» above the bookmarks: Enter or «Створити» saves it (a pasted link is only put into the field: an accidental paste must not create a bookmark). Saved already —
 * «Вже збережено» with «Відкрити», nothing is doubled. The title is the host until the site's own arrives.
 */
export const NewLinkInput = memo(function NewLinkInput({
  onOpen
}: {
  onOpen: (id: string) => void
}): ReactElement {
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
      {/* data-page-new: no lime header button here, so `N` puts the caret in this field. */}
      <QuickAdd
        label="Нова закладка"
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
        onValueChange={setText}
        maxLength={2048}
        onBlur={() => setTouched(!!text.trim())}
        onKeyDown={(e) => {
          // The button is disabled for a non-link, so the form never submits: Enter only says why.
          if (e.key === 'Enter' && invalid) {
            e.preventDefault()
            setTouched(true)
          }
        }}
        placeholder="Вставте посилання й Enter"
        reason={invalid ? NOT_A_LINK : reason}
        pending={create.isPending}
      />
      {showError && (
        <p id={hintId} className="max-w-xl px-4 text-caption text-destructive">
          {NOT_A_LINK}
        </p>
      )}
    </form>
  )
})
