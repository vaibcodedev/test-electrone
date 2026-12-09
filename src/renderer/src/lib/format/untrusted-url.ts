import { parseVaultHref } from '@shared/wikilinks'

/** A web or mail address: the only kind a link from a model's text may open (after the person confirms it). */
export const isWebUrl = (url: string | undefined): url is string =>
  !!url && /^(https?:\/\/|mailto:)/i.test(url.trim())

/**
 * react-markdown's `urlTransform` for a model's text (`Markdown untrusted`). Record links (`vault:note/<id>`) stay
 * as they are; a link's or a picture's web address stays as data for the confirmation and the placeholder, which
 * never put it into `href` / `src`; anything else (`javascript:`, `data:`, `file:`, relative paths) is dropped.
 */
export function untrustedUrl(url: string, _key?: string, node?: { tagName?: string }): string {
  if (parseVaultHref(url)) return url
  const tag = node?.tagName
  return (tag === 'a' || tag === 'img') && isWebUrl(url) ? url.trim() : ''
}

/** The host of an address for a short label; the address itself when it doesn't parse. */
export function hostOf(url: string): string {
  try {
    return new URL(url).host || url
  } catch {
    return url
  }
}
