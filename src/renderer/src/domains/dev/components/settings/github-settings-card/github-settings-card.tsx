import type { ReactElement } from 'react'
import { useNavigate } from 'react-router'
import { useApi } from '@/api/query'
import { Button } from '@/components/ui/button'
import { SettingsRow, SettingsSection } from '@/components/common/form/settings-section'
import { GithubDisconnectButton } from '../../github/github-disconnect-button'
import { GithubTokenField } from '../../github/github-token-field'
/** Settings → GitHub: connection status + token field. */
export function GithubSettingsCard(): ReactElement {
  const navigate = useNavigate()
  const { data: status } = useApi('github', 'status')
  return (
    <SettingsSection
      id="github"
      title="GitHub"
      hint="Репозиторії, issues і коміти в розділі «Розробка → GitHub». Токен лише на читання."
    >
      {status?.connected ? (
        <SettingsRow
          label={`Підключено як @${status.login}`}
          hint={
            status.rateRemaining !== null
              ? `Залишилося запитів: ${status.rateRemaining}`
              : undefined
          }
        >
          <Button size="sm" variant="soft" onClick={() => navigate('/dev/github')}>
            Відкрити
          </Button>
          <GithubDisconnectButton size="sm" />
        </SettingsRow>
      ) : (
        <>
          {status?.error && <p className="text-caption text-destructive">{status.error}</p>}
          <GithubTokenField compact submitVariant="subtle" />
          <Button
            variant="link"
            className="self-start text-caption"
            onClick={() => navigate('/dev/github')}
          >
            Як створити токен — покроковий гайд
          </Button>
        </>
      )}
    </SettingsSection>
  )
}
