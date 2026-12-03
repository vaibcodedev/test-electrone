/**
 * What «Підтягувати дані сайтів» may connect to: public http(s) sites only. Never this computer, the local network,
 * link-local / cloud metadata addresses (169.254.169.254) or other special ranges — a bookmark must not become a
 * way to poke at the router or a service on localhost (SSRF). Checked for every hop, redirects included, against
 * the address the connection really goes to (safe-fetch pins it).
 */
import { BlockList, isIP } from 'net'

const BLOCKED = new BlockList()
for (const [net, prefix] of [
  ['0.0.0.0', 8], // «this network»
  ['10.0.0.0', 8],
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local, cloud metadata
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4] // reserved, broadcast
] as const)
  BLOCKED.addSubnet(net, prefix, 'ipv4')
for (const [net, prefix] of [
  ['::', 128], // unspecified
  ['::1', 128], // loopback
  ['::', 96], // IPv4-compatible (deprecated)
  ['100::', 64], // discard
  ['2001:db8::', 32], // documentation
  ['fc00::', 7], // unique local
  ['fe80::', 10], // link-local
  ['fec0::', 10], // site-local (deprecated)
  ['ff00::', 8] // multicast
] as const)
  BLOCKED.addSubnet(net, prefix, 'ipv6')

/** The IPv4 address inside an IPv4-mapped (::ffff:a.b.c.d) or NAT64 (64:ff9b::a.b.c.d) IPv6 address. */
function embeddedIpv4(address: string): string | null {
  const a = address.toLowerCase()
  const m = /^(?:::ffff:(?:0:)?|64:ff9b::)(.+)$/.exec(a)
  if (!m) return null
  if (isIP(m[1]) === 4) return m[1]
  const hex = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(m[1])
  if (!hex) return null
  const hi = parseInt(hex[1], 16)
  const lo = parseInt(hex[2], 16)
  return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.')
}

/** true — not a public internet address (or not an address at all). */
export function isBlockedAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, '').replace(/%.*$/, '')
  const family = isIP(ip)
  if (family === 4) return BLOCKED.check(ip, 'ipv4')
  if (family !== 6) return true
  const v4 = embeddedIpv4(ip)
  if (v4) return BLOCKED.check(v4, 'ipv4')
  return BLOCKED.check(ip, 'ipv6')
}

/** Names that always mean this computer or the local network, whatever DNS says. */
export function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, '')
  return (
    !h ||
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.lan') ||
    h.endsWith('.home.arpa') ||
    // A single label («router», «nas») is a name on the local network.
    (!h.includes('.') && isIP(h) === 0)
  )
}

/** Ports a site is read on: the web's own (a bookmark of «:8080» is still read; «:22», «:6379» never). */
const PORTS = new Set(['', '80', '443', '8080', '8443'])

/**
 * Why this URL may not be requested, or null when it may (its host is still resolved and checked before the
 * connection: `isBlockedAddress`).
 */
export function urlRefusal(url: URL): string | null {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'scheme'
  if (url.username || url.password) return 'credentials'
  if (!PORTS.has(url.port)) return 'port'
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host)) return isBlockedAddress(host) ? 'address' : null
  if (isBlockedHostname(host)) return 'hostname'
  return null
}
