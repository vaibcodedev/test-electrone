import { Fragment, type ReactElement } from 'react'

/** {variables} of a template stand out in its text, as when the template is filled in. */
export function TemplateText({ text }: { text: string }): ReactElement {
  const parts = text.split(/(\{[\p{L}\w-]+\})/gu)
  return (
    <p className="text-lead leading-relaxed whitespace-pre-wrap wrap-anywhere">
      {parts.map((p, i) =>
        /^\{[\p{L}\w-]+\}$/u.test(p) ? (
          <mark key={i} className="rounded-md bg-foreground/10 px-1 font-medium text-foreground">
            {p}
          </mark>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </p>
  )
}
