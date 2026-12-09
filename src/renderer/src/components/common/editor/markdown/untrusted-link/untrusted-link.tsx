import { useRef, type ReactElement, type ReactNode } from 'react'
import { ExternalLink } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from '@/components/ui/alert-dialog'
import { openUrl } from '@/lib/platform/open-url'
import { cn } from '@/lib/utils'

/**
 * A web link in a model's text (`Markdown untrusted`). A model that read private records or a poisoned page could
 * put that data into the address, so one click never opens it: the dialog shows the whole address first, and only
 * «Відкрити» hands it to the browser (`openUrl` → `api.app.openExternal`). There is no `href` in the page at all.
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
  const cancelRef = useRef<HTMLButtonElement>(null)
  return (
    <AlertDialog>
      <AlertDialogTrigger
        data-untrusted-link
        className={cn(
          'inline text-left underline decoration-foreground/30 underline-offset-3 hover:decoration-current',
          className
        )}
      >
        {children}
      </AlertDialogTrigger>
      <AlertDialogContent
        onOpenAutoFocus={(e) => {
          // «Скасувати» first, as in every confirmation: Enter never opens an address unread.
          e.preventDefault()
          cancelRef.current?.focus()
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Відкрити посилання?</AlertDialogTitle>
          <AlertDialogDescription>
            Посилання з відповіді ШІ відкриється в браузері. Перевірте адресу: у ній можуть бути
            ваші дані.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <p
          data-untrusted-href
          className="selectable max-h-40 overflow-y-auto rounded-xl bg-surface px-3 py-2 font-mono text-caption wrap-anywhere"
        >
          {href}
        </p>
        <AlertDialogFooter>
          <AlertDialogCancel ref={cancelRef} variant="soft">
            Скасувати
          </AlertDialogCancel>
          <AlertDialogAction onClick={() => void openUrl(href)}>
            <ExternalLink />
            Відкрити
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
