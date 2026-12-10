/** A multipart/form-data body built by hand: the fetch port takes bytes, so Electron's net and the fakes see the same. */
import { randomBytes } from 'node:crypto'

export interface FormPart {
  name: string
  /** Present — a file part. */
  filename?: string
  type?: string
  data: string | Uint8Array
}

export interface Multipart {
  body: Uint8Array<ArrayBuffer>
  contentType: string
}

const enc = new TextEncoder()
/** Names and file names here are Vault's own (hashes, `metadata`, `worker.js`): quotes and line breaks never occur. */
const safe = (s: string): string => s.replace(/["\r\n]/g, '_')

export function multipart(parts: FormPart[]): Multipart {
  const boundary = `----vault${randomBytes(12).toString('hex')}`
  const chunks: Uint8Array[] = []
  for (const p of parts) {
    let head = `--${boundary}\r\nContent-Disposition: form-data; name="${safe(p.name)}"`
    if (p.filename !== undefined) head += `; filename="${safe(p.filename)}"`
    head += '\r\n'
    if (p.type) head += `Content-Type: ${p.type}\r\n`
    chunks.push(enc.encode(`${head}\r\n`))
    chunks.push(typeof p.data === 'string' ? enc.encode(p.data) : p.data)
    chunks.push(enc.encode('\r\n'))
  }
  chunks.push(enc.encode(`--${boundary}--\r\n`))
  const body = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0))
  let at = 0
  for (const c of chunks) {
    body.set(c, at)
    at += c.length
  }
  return { body, contentType: `multipart/form-data; boundary=${boundary}` }
}
