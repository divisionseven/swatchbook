import type { Hex, Look } from '../types'
import { contrast, mix } from './color'

export const WIDTH = 192
export const HEIGHT = 116

type Paint = Pick<Look, 'surfaces' | 'text' | 'accent' | 'danger' | 'success' | 'warning' | 'pro' | 'mode'>
const bar = (x: number, y: number, w: number, color: string, h = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${color}"/>`

// The app in small: a list of sessions, a message, a reply, some code and a button.
function inside(l: Paint): string {
  const [page, card, panel, menu] = l.surfaces
  const [main, second, muted] = l.text
  const isDark = l.mode === 'dark'
  const well = isDark ? menu : page
  return `<rect width="192" height="116" fill="${isDark ? card : panel}"/><rect width="46" height="116" fill="${page}"/><rect x="6" y="26" width="34" height="13" rx="4" fill="${mix(page, main, 0.1)}"/>`
    + bar(11, 14, 16, muted) + bar(11, 30.5, 20, main) + bar(11, 47, 24, muted) + bar(11, 60, 14, muted) + bar(11, 73, 21, muted)
    + `<rect x="112" y="11" width="68" height="18" rx="7" fill="${well}"/>${bar(121, 18, 50, main)}`
    + bar(60, 40, 104, main) + bar(60, 50, 76, second)
    + `<rect x="60" y="61" width="120" height="29" rx="5" fill="${isDark ? page : well}"/>`
    + bar(68, 68, 20, l.pro) + bar(92, 68, 30, l.accent) + bar(126, 68, 14, second) + bar(76, 78, 34, l.success) + bar(114, 78, 18, l.warning) + bar(136, 78, 12, l.danger)
    + `<rect x="60" y="97" width="32" height="11" rx="5.500" fill="${l.accent}"/>`
}

const NORMAL: { light: Paint; dark: Paint } = {
  light: { mode: 'light', surfaces: ['#f1f1ee', '#f6f6f4', '#fcfcfb', '#fcfcfb'], text: ['#0b0b0b', '#55534e', '#79776f'], accent: '#d97757', danger: '#c7403a', success: '#3c7d3a', warning: '#a06a0c', pro: '#7a52b3' },
  dark: { mode: 'dark', surfaces: ['#0f0f0f', '#151515', '#1c1c1b', '#262625'], text: ['#f0efec', '#c3c2b7', '#94928a'], accent: '#d97757', danger: '#f2777a', success: '#8fc77a', warning: '#e5b567', pro: '#b49ce1' },
}

/** A theme's picture. `null` is the app's own look, half light and half dark. The one in use wears a ring and a check. */
export function preview(l: Paint | null, width: number, isUsed: boolean): string {
  const accent: Hex = l ? l.accent : NORMAL.dark.accent
  const ink = contrast(accent, '#ffffff') > 2.6 ? '#ffffff' : '#101010'
  const art = l ? inside(l) : `${inside(NORMAL.light)}<g clip-path="url(#h)">${inside(NORMAL.dark)}</g>`
  const ring = isUsed
    ? `<rect x="1.500" y="1.500" width="189" height="113" rx="9.500" fill="none" stroke="${accent}" stroke-width="3"/><circle cx="173" cy="97" r="10" fill="${accent}" stroke="${l ? l.surfaces[l.mode === 'dark' ? 1 : 2] : NORMAL.dark.surfaces[1]}" stroke-width="2.500"/><path d="M168.800 97.300l3 3 5.400-6" fill="none" stroke="${ink}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/>`
    : '<rect x=".5" y=".5" width="191" height="115" rx="10.500" fill="none" stroke="#7a7f89" stroke-opacity=".4"/>'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${Math.round((width * HEIGHT) / WIDTH)}" viewBox="0 0 192 116"><defs><clipPath id="w"><rect width="192" height="116" rx="11"/></clipPath><clipPath id="h"><path d="M126 0h66v116H92z"/></clipPath></defs><g clip-path="url(#w)">${art}</g>${ring}</svg>`
}

/** The card that adds a theme. */
export const ADD = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="387" viewBox="0 0 192 116"><rect x="1" y="1" width="190" height="114" rx="10" fill="#8d929c" fill-opacity=".08" stroke="#7a7f89" stroke-opacity=".75" stroke-width="1.200" stroke-dasharray="4 4"/><path d="M96 48v20M86 58h20" stroke="#7a7f89" stroke-width="2.400" stroke-linecap="round"/></svg>`
