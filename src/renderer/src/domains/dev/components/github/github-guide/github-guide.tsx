import type { ReactElement } from 'react'
import { openUrl } from '@/lib/platform/open-url'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NEW_TOKEN_URL, TOKEN_STEPS } from '../../../model/github'
import { GithubTokenField } from '../github-token-field'
/** Step-by-step guide to create a read-only fine-grained token. */
export function GithubGuide(): ReactElement {
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-body">
        {TOKEN_STEPS.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <Button variant="subtle" className="self-start" onClick={() => openUrl(NEW_TOKEN_URL)}>
        <ExternalLink /> Створити токен на GitHub
      </Button>
      <GithubTokenField />
    </div>
  )
}
