/**
 * Selected language → detections it already covers. TSX is a superset of JSX: a TSX component without type
 * annotations is detected as JSX, but it renders fine, so «Схоже на JSX» would be a false alarm.
 */
export const COMPATIBLE: Partial<Record<string, string[]>> = {
  tsx: ['jsx', 'typescript', 'javascript'],
  typescript: ['javascript'],
  jsx: ['javascript']
}
