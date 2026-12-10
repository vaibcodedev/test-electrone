/**
 * Code colours for the phone: highlight.js core with the languages records hold most — scripts, JSON, HTML and the
 * shell (the desktop's full set would add a third to the app). The output is escaped HTML of `<span class>` only — no styles, so the CSP stays strict; the colours
 * come from styles/code.css like on the computer. Another language stays plain text.
 */
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'

for (const [name, lang] of Object.entries({ bash, javascript, json, typescript, xml }))
  hljs.registerLanguage(name, lang)
hljs.registerAliases(['jsx', 'mjs', 'cjs'], { languageName: 'javascript' })
hljs.registerAliases(['sh', 'shell', 'zsh', 'console', 'powershell', 'ps1'], {
  languageName: 'bash'
})

const escape = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** HTML of the highlighted code; an unknown language — the text escaped. */
export function highlight(code: string, lang: string): string {
  const name = lang.toLowerCase()
  if (!name || !hljs.getLanguage(name)) return escape(code)
  return hljs.highlight(code, { language: name, ignoreIllegals: true }).value
}
