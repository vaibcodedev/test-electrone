/**
 * Code colours for the phone: highlight.js core with the languages records hold most (a subset of the desktop's
 * `common` set: all of it would add a fifth to the app). The output is escaped HTML of `<span class>` only — no styles,
 * so the CSP stays strict; the colours come from styles/code.css like on the computer. Another language stays plain
 * text; a block without a language is guessed among these, as the desktop guesses (rehype-highlight `detect`).
 */
import hljs from 'highlight.js/lib/core'
import bash from 'highlight.js/lib/languages/bash'
import c from 'highlight.js/lib/languages/c'
import cpp from 'highlight.js/lib/languages/cpp'
import csharp from 'highlight.js/lib/languages/csharp'
import css from 'highlight.js/lib/languages/css'
import diff from 'highlight.js/lib/languages/diff'
import go from 'highlight.js/lib/languages/go'
import ini from 'highlight.js/lib/languages/ini'
import java from 'highlight.js/lib/languages/java'
import javascript from 'highlight.js/lib/languages/javascript'
import json from 'highlight.js/lib/languages/json'
import markdown from 'highlight.js/lib/languages/markdown'
import php from 'highlight.js/lib/languages/php'
import python from 'highlight.js/lib/languages/python'
import rust from 'highlight.js/lib/languages/rust'
import sql from 'highlight.js/lib/languages/sql'
import typescript from 'highlight.js/lib/languages/typescript'
import xml from 'highlight.js/lib/languages/xml'
import yaml from 'highlight.js/lib/languages/yaml'

const LANGUAGES = {
  bash,
  c,
  cpp,
  csharp,
  css,
  diff,
  go,
  ini,
  java,
  javascript,
  json,
  markdown,
  php,
  python,
  rust,
  sql,
  typescript,
  xml,
  yaml
}
for (const [name, lang] of Object.entries(LANGUAGES)) hljs.registerLanguage(name, lang)
hljs.registerAliases(['jsx', 'mjs', 'cjs'], { languageName: 'javascript' })
hljs.registerAliases(['sh', 'shell', 'zsh', 'console', 'powershell', 'ps1'], {
  languageName: 'bash'
})

const escape = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** HTML of the highlighted code; an unknown language — the text escaped; no language — a guess, or plain. */
export function highlight(code: string, lang: string | undefined): string {
  // Plain text gets no language back and comes out escaped as it is.
  if (lang === undefined) return hljs.highlightAuto(code).value
  const name = lang.toLowerCase()
  if (!name || !hljs.getLanguage(name)) return escape(code)
  return hljs.highlight(code, { language: name, ignoreIllegals: true }).value
}
