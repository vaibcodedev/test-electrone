/**
 * The app's transport for safe-fetch: Node http(s) straight to the checked address. Not Electron's net: Chromium
 * resolves the host again on its own (a second DNS answer could point at the local network) and shares the
 * session's cookies. Here there is no cookie jar, no credentials, no proxy, one request per call, no redirects.
 */
import { lookup } from 'dns/promises'
import { request as httpRequest, type IncomingMessage } from 'http'
import { request as httpsRequest } from 'https'
import { isIP } from 'net'
import { createBrotliDecompress, createGunzip, createInflate } from 'zlib'
import type { Readable } from 'stream'
import { FetchRefused, type LinkResponse, type LinkTransport } from './safe-fetch'

function decoded(res: IncomingMessage): Readable {
  switch ((res.headers['content-encoding'] ?? '').trim().toLowerCase()) {
    case 'gzip':
    case 'x-gzip':
      return res.pipe(createGunzip())
    case 'deflate':
      return res.pipe(createInflate())
    case 'br':
      return res.pipe(createBrotliDecompress())
    default:
      return res
  }
}

function headersOf(res: IncomingMessage): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {}
  for (const [k, v] of Object.entries(res.headers))
    out[k.toLowerCase()] = Array.isArray(v) ? v[0] : v
  return out
}

export const nodeTransport: LinkTransport = {
  async resolve(hostname) {
    return (await lookup(hostname, { all: true, verbatim: true })).map((a) => a.address)
  },

  get(url, address, { signal, maxBytes, headers }) {
    return new Promise<LinkResponse>((resolve, reject) => {
      const https = url.protocol === 'https:'
      const hostname = url.hostname.replace(/^\[|\]$/g, '')
      const req = (https ? httpsRequest : httpRequest)(
        {
          host: address,
          family: isIP(address),
          port: url.port || (https ? 443 : 80),
          path: `${url.pathname}${url.search}`,
          method: 'GET',
          headers: { ...headers, Host: url.host },
          // The certificate is checked against the site's name, not the address we connect to.
          servername: isIP(hostname) ? undefined : hostname,
          agent: false,
          signal
        },
        (res) => {
          const status = res.statusCode ?? 0
          const out = headersOf(res)
          if (status >= 300 && status < 400) {
            res.resume()
            resolve({ status, headers: out, body: Buffer.alloc(0) })
            return
          }
          if (Number(out['content-length']) > maxBytes) {
            res.destroy()
            reject(new FetchRefused('size'))
            return
          }
          const stream = decoded(res)
          const chunks: Buffer[] = []
          let size = 0
          stream.on('data', (chunk: Buffer) => {
            size += chunk.byteLength
            // Counted after decompression: a small gzip bomb can't fill the memory.
            if (size > maxBytes) {
              res.destroy()
              stream.destroy()
              reject(new FetchRefused('size'))
              return
            }
            chunks.push(chunk)
          })
          stream.on('end', () => resolve({ status, headers: out, body: Buffer.concat(chunks) }))
          stream.on('error', (e) => reject(e))
          res.on('error', (e) => reject(e))
        }
      )
      req.on('error', (e) => reject(signal.aborted ? new FetchRefused('timeout') : e))
      req.end()
    })
  }
}
