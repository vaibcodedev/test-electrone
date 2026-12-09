import { type ReactElement } from 'react'
import { Copy, ExternalLink, Mail, Plus } from 'lucide-react'
import { type Client } from '@shared/domain/crm'
import { openUrl } from '@/lib/platform/open-url'
import { copyText } from '@/components/common/actions/copy-text'
import { IconAction } from '@/components/common/actions/icon-action'
import { useDetailMode } from '@/components/common/record/detail-mode-model'
import { InfoList, InfoRow } from '@/components/common/data/info-list'
import { Button } from '@/components/ui/button'
import { COMPANY_ID } from '../../../model/constants'

const hasContacts = (c: Client): boolean =>
  !!(c.company || c.email || c.phone || c.messenger || c.website)

export function ContactsView({ c }: { c: Client }): ReactElement {
  const mode = useDetailMode()
  // Same pattern as «Доступи» and «Етапи оплати»: the empty group offers the step that fills it.
  // The aside is on card → soft.
  if (!hasContacts(c))
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="trim-cap text-caption text-muted-foreground">Контактів ще немає.</p>
        <Button
          variant="soft"
          size="xs"
          onClick={() => {
            mode.setEditing(true)
            requestAnimationFrame(() => document.getElementById(COMPANY_ID)?.focus())
          }}
        >
          <Plus /> Додати контакти
        </Button>
      </div>
    )
  const copy = (text: string, message: string) => () => void copyText(text, message)
  return (
    <InfoList>
      {c.company && <InfoRow label="Компанія">{c.company}</InfoRow>}
      {c.email && (
        <InfoRow
          label="Email"
          actions={
            <>
              <IconAction
                className="text-muted-foreground"
                label={`Написати: ${c.email}`}
                onClick={() => void openUrl(`mailto:${c.email}`)}
              >
                <Mail />
              </IconAction>
              <IconAction
                className="text-muted-foreground"
                label="Скопіювати email"
                onClick={copy(c.email, 'Email скопійовано')}
              >
                <Copy />
              </IconAction>
            </>
          }
        >
          {c.email}
        </InfoRow>
      )}
      {c.phone && (
        <InfoRow
          label="Телефон"
          actions={
            <IconAction
              className="text-muted-foreground"
              label="Скопіювати телефон"
              onClick={copy(c.phone, 'Телефон скопійовано')}
            >
              <Copy />
            </IconAction>
          }
        >
          {c.phone}
        </InfoRow>
      )}
      {c.messenger && (
        <InfoRow
          label="Месенджер"
          actions={
            <IconAction
              className="text-muted-foreground"
              label="Скопіювати месенджер"
              onClick={copy(c.messenger, 'Месенджер скопійовано')}
            >
              <Copy />
            </IconAction>
          }
        >
          {c.messenger}
        </InfoRow>
      )}
      {c.website && (
        <InfoRow
          label="Сайт"
          actions={
            <>
              <IconAction
                className="text-muted-foreground"
                label="Відкрити сайт"
                onClick={() => void openUrl(c.website)}
              >
                <ExternalLink />
              </IconAction>
              <IconAction
                className="text-muted-foreground"
                label="Скопіювати посилання"
                onClick={copy(c.website, 'Посилання скопійовано')}
              >
                <Copy />
              </IconAction>
            </>
          }
        >
          {c.website.replace(/^https?:\/\/(www\.)?/i, '')}
        </InfoRow>
      )}
    </InfoList>
  )
}
