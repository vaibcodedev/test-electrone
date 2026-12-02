import { type ReactElement } from 'react'
import { projectInputSchema, type ProjectPatch, type ProjectSummary } from '@shared/domain/crm'
import { limitsOf } from '@/lib/form/limits'
import { useReadOnly } from '@/components/common/record/detail-mode-model'
import { SectionLabel } from '@/components/common/data/section-label'
import { LinkInput } from '@/components/common/form/link-input'
import { Separator } from '@/components/ui/separator'

const PROJECT_L = limitsOf(projectInputSchema)

const LINK_FIELDS: {
  key: 'repoUrl' | 'stagingUrl' | 'prodUrl' | 'adminUrl'
  label: string
  placeholder: string
}[] = [
  { key: 'prodUrl', label: 'Прод', placeholder: 'https://…' },
  { key: 'stagingUrl', label: 'Стейджинг', placeholder: 'https://staging.…' },
  { key: 'adminUrl', label: 'Адмінка', placeholder: 'https://admin.shopify.com/…' },
  { key: 'repoUrl', label: 'Репозиторій', placeholder: 'https://github.com/…' }
]

/** Project links + a separator; in view mode only the filled ones, and nothing at all when none are. */
export function ProjectLinks({
  project,
  patch
}: {
  project: ProjectSummary
  patch: (p: ProjectPatch) => void
}): ReactElement | null {
  const readOnly = useReadOnly()
  const fields = LINK_FIELDS.filter((f) => !readOnly || project[f.key])
  if (!fields.length) return null
  return (
    <>
      <section className="flex flex-col gap-3">
        <SectionLabel>Посилання</SectionLabel>
        {fields.map((f) => (
          <LinkInput
            key={f.key}
            label={f.label}
            value={project[f.key]}
            placeholder={f.placeholder}
            maxLength={PROJECT_L[f.key]}
            openLabel={`Відкрити: ${f.label}`}
            onSave={(v) => patch({ [f.key]: v })}
          />
        ))}
      </section>
      <Separator />
    </>
  )
}
