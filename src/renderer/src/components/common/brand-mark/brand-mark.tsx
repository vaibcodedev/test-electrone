import type { ReactElement, SVGProps } from 'react'

/**
 * The app mark without its tile: the open dial ring and the keyhole, in the current text colour. The same
 * drawing as build/icon.svg (icon, tray, splash) — change them together.
 */
export function BrandMark(props: SVGProps<SVGSVGElement>): ReactElement {
  return (
    <svg viewBox="96 96 320 320" fill="currentColor" aria-hidden="true" {...props}>
      <path
        d="M256 96a160 160 0 1 1-113 46"
        fill="none"
        stroke="currentColor"
        strokeWidth="34"
        strokeLinecap="round"
      />
      <circle cx="256" cy="216" r="42" />
      <path
        d="M231 246h50l22 90H209z"
        stroke="currentColor"
        strokeWidth="14"
        strokeLinejoin="round"
      />
    </svg>
  )
}
