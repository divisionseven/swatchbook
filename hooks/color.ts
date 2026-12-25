import type { Hex } from '../types'

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const hexOf = (c: Rgb): Hex => `#${c.map(n => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')).join('')}`

/** `#rgb`, `#rrggbb` or either with see-through digits, laid over `ground`. Anything else is undefined. */
export function solid(value: unknown, ground: Hex = '#000000'): Hex | undefined {
  if (typeof value !== 'string') return undefined
  let h = value.trim().toLowerCase()
  if (/^#[0-9a-f]{3,4}$/.test(h)) h = `#${[...h.slice(1)].map(c => c + c).join('')}`
  if (/^#[0-9a-f]{6}$/.test(h)) return h as Hex
  if (!/^#[0-9a-f]{8}$/.test(h)) return undefined
  return mix(ground, h.slice(0, 7) as Hex, parseInt(h.slice(7), 16) / 255)
}

/** `amount` of the way from `a` to `b`. */
export function mix(a: Hex, b: Hex, amount: number): Hex {
  const [x, y] = [rgb(a), rgb(b)]
  return hexOf(x.map((n, i) => n + ((y[i] ?? n) - n) * amount) as Rgb)
}

export function luminance(hex: Hex): number {
  const [r, g, b] = rgb(hex).map(n => (n / 255 <= 0.03928 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4)) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function contrast(a: Hex, b: Hex): number {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

/** How far from gray: 0 to 1. */
export function colorfulness(hex: Hex): number {
  const c = rgb(hex)
  return (Math.max(...c) - Math.min(...c)) / 255
}

/** `color`, moved toward white or black no further than it takes to stand `least` to 1 on every ground. */
export function readable(color: Hex, grounds: Hex[], least: number): Hex {
  const end: Hex = luminance(grounds[0] ?? '#000000') < 0.18 ? '#ffffff' : '#000000'
  for (let i = 0; i <= 50; i++) {
    const c = mix(color, end, i / 50)
    if (grounds.every(g => contrast(c, g) >= least)) return c
  }
  return end
}
