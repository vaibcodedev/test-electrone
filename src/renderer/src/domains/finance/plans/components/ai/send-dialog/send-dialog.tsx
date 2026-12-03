import { useId, type ReactElement } from 'react'
import { ChevronDown, Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { type Request } from '../../../model/types'

/**
 * «Що буде надіслано»: the request exactly as main built it — the data first, the instructions to the model under a
 * fold — and «Надіслати». Nothing goes before the click.
 */
export function SendDialog({
  title,
  purpose,
  request,
  onSend,
  onClose
}: {
  title: string
  /** What the answer is for, one sentence. */
  purpose: string
  request: Request
  onSend: () => void
  onClose: () => void
}): ReactElement {
  const { preview, sending, error } = request
  const reasonId = useId()
  return (
    <Dialog open={request.open} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex flex-col overflow-hidden sm:max-w-2xl" data-plan-ai-send>
        <DialogHeader>
          <DialogTitle className="font-display text-heading">{title}</DialogTitle>
          <DialogDescription>
            {preview
              ? `${purpose} Піде лише текст нижче — без назв, нотаток і записів. Куди: ${preview.provider}${preview.local ? ' на цьому комп’ютері, в інтернет нічого не йде' : preview.privacy ? ` — ${preview.privacy}` : ''}.`
              : purpose}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          {preview ? (
            <>
              <span className="text-caption font-semibold text-muted-foreground">
                Що буде надіслано
              </span>
              <pre
                aria-label="Що буде надіслано"
                className="rounded-xl bg-surface p-4 font-mono text-caption whitespace-pre-wrap wrap-anywhere text-foreground"
              >
                {preview.prompt}
              </pre>
              <Collapsible>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="group/fold -ml-3">
                    <ChevronDown
                      data-icon="inline-start"
                      className="transition-transform group-data-[state=open]/fold:rotate-180"
                    />
                    Інструкція для моделі
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <pre className="mt-2 rounded-xl bg-surface p-4 font-mono text-caption whitespace-pre-wrap wrap-anywhere text-muted-foreground">
                    {preview.system}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            </>
          ) : (
            !error && (
              <div className="flex flex-col gap-2" aria-busy="true">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-40 rounded-xl" />
              </div>
            )
          )}
        </DialogBody>
        <DialogFooter>
          {/* Always mounted: a live region that appears together with its text is not announced. */}
          <p
            id={reasonId}
            aria-live="polite"
            className={cn(
              'mr-auto self-center text-caption',
              error ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {error ?? (sending ? 'Чекаю на відповідь ШІ…' : '')}
          </p>
          <Button variant="soft" onClick={onClose}>
            Скасувати
          </Button>
          <Button
            variant="default"
            disabled={!preview || sending}
            aria-describedby={error ? reasonId : undefined}
            onClick={onSend}
          >
            {sending ? <Spinner data-icon="inline-start" /> : <Sparkles data-icon="inline-start" />}
            {error && preview ? 'Надіслати ще раз' : 'Надіслати'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
