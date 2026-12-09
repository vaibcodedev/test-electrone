import { createContext, useContext, useState, type ReactElement, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Confirm } from '@/components/common/feedback/confirm'
import { hostOf } from '@/lib/format/untrusted-url'
import { openUrl } from '@/lib/platform/open-url'
import { cn } from '@/lib/utils'

/**
 * Inside an UntrustedLink: a link or a picture there (`[![a](…)](…)`) is plain text — a button in a button opened both
 * dialogs at once.
 */
const InsideLink = createContext(false)

/**
 * A link in running text that wraps with the line like a word. Not a `<button>`: Chromium lays any button out as an
 * inline block (a long label broke off onto lines of its own, the comma after it too), and a `display: contents`
 * button stops taking focus (checked in Electron 44). So an `<a>` without `href` (it can't navigate anywhere) with the
 * button role, a Tab stop, Enter / Space — and the shadcn Button's link look on it.
 */
const IN_TEXT =
  'inline h-auto p-0 text-left align-baseline text-[length:inherit] leading-[inherit] font-normal whitespace-normal select-text underline-offset-3 active:translate-none'

/**
 * A web link in a model's text (`Markdown untrusted`). A model that read private records or a poisoned page could
 * put that data into the address, so one click never opens it: the confirmation shows where it goes — the host in
 * bold (punycode, without a «user@» part: `bank.com.evil.com` and `bank.com@evil.com` read as what they are) and
 * the whole address — and only «Відкрити» hands it over (`openUrl` → `api.app.openExternal`). No `href` in the page.
 */
export function UntrustedLink({
  href,
  children,
  className
}: {
  /** An http(s) or mailto address (`isWebUrl`). */
  href: string
  children: ReactNode
  className?: string
}): ReactElement {
  const nested = useContext(InsideLink)
  const [open, setOpen] = useState(false)
  if (nested) return <span className={className}>{children}</span>
  const mail = /^mailto:/i.test(href)
  return (
    <>
      <Button variant="link" asChild className={cn(IN_TEXT, className)}>
        <a
          role="button"
          tabIndex={0}
          data-untrusted-link
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return
            e.preventDefault()
            setOpen(true)
          }}
        >
          <InsideLink.Provider value>{children}</InsideLink.Provider>
        </a>
      </Button>
      <Confirm
        open={open}
        onOpenChange={setOpen}
        tone="default"
        title="Відкрити посилання?"
        confirmLabel="Відкрити"
        onConfirm={() => void openUrl(href)}
        description={
          <>
            {mail
              ? 'Посилання з відповіді ШІ відкриється в поштовому клієнті.'
              : 'Посилання з відповіді ШІ відкриється в браузері.'}{' '}
            Перевірте адресу: у ній можуть бути ваші дані.
            <span data-untrusted-host className="mt-3 block font-semibold text-foreground">
              {mail ? href.replace(/^mailto:/i, '').split('?')[0] : hostOf(href)}
            </span>
            <span
              data-untrusted-href
              className="selectable mt-2 block max-h-40 overflow-y-auto rounded-xl bg-surface px-3 py-2 font-mono text-caption text-foreground"
            >
              {href}
            </span>
          </>
        }
      />
    </>
  )
}
