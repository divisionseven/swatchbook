import type { BoxProps, On, RenderElement } from 'claude-code'

// The desktop app redraws a pane at every row it scrolls, and after each redraw gives focus back to whatever had it.
// While a finger or wheel is still moving, that pulls the pane back up (anthropics/claude-code#116129). So a pane that
// scrolls must hold nothing the app can focus again:
// - a clicked button takes a new key at once;
// - a button pressed from the keyboard, or a field with the cursor, takes one at the first scroll. A field keeps its text;
// - the pane's outermost box, which a click on a gap would focus, is one that scrolls sideways. The app lets every
//   other kind take focus. Its content is as wide as the pane, so there is nothing to scroll.

// The app also throws the pane some 25 rows up as it redraws after a click. A person's scroll starts with small steps,
// so one long leap soon after a click, out of stillness, is the app's: the pane goes back to where it was.

type Node = RenderElement | string
type Loose = { type: string; props?: Record<string, unknown>; children?: Node[] }

const MARK = '~free'
/** A Tab that brings a field into view scrolls too. That is not the person leaving it. */
const SETTLE = 400
/** A click focuses its button a moment before it presses it. The keyboard gets there well ahead. */
const CLICK = 500
/** A leap: at least this many rows, this soon after a click, and this long after the last scroll. */
const LEAP = { rows: 8, after: 1500, still: 120 }
/** One leap can arrive in several parts. */
const PARTS = 150

let isOnDesktop = false
let times = 0
let place = 0
let scrolledAt = 0
let clickedAt = 0
let leaptAt = 0
let focused = { key: '', at: 0 }
let held: { key: string; at: number } | null = null
let freed: { key: string; name: string; text?: string; was?: unknown } | null = null
const fields = new Set<string>()
const texts = new Map<string, string>()

const baseOf = (key: string) => key.split(MARK)[0] ?? key
/** The key a control is drawn under now. */
export const drawnAs = (key: string) => (freed?.key === key ? freed.name : key)

/** Has a control drawn under a new key from the next redraw on, so the app finds nothing to focus again. */
const free = (key: string) => {
  times += 1
  const text = fields.has(key) ? texts.get(key) : undefined
  freed = { key, name: `${key}${MARK}${times}`, ...(text === undefined ? {} : { text }) }
  held = null
}

export function freeScroll(on: On, requestId: string) {
  // The engine remembers the control last pressed. Whenever the pane itself takes focus, the desktop app asks for
  // that control and scrolls back to it, however far away it is. So on the desktop nothing is remembered: the
  // app's own focus still moves as usual. In a terminal the engine's memory is the focus, so it stays.
  on('ui.focus', { requestId }, ($, e, next) => {
    if (!isOnDesktop || e.element === undefined) return next(e)
    const key = baseOf(e.element)
    focused = { key, at: Date.now() }
    clickedAt = focused.at
    if (fields.has(key)) held = { key, at: Date.now() + SETTLE }
    else if (held?.key !== key) held = null
    return {}
  })
  on('ui.press', { requestId }, ($, e, next) => {
    const key = baseOf(e.element)
    clickedAt = Date.now()
    if (isOnDesktop && focused.key === key && Date.now() - focused.at < CLICK) free(key)
    else held = { key, at: 0 }
    return next(e)
  })
  on('ui.input', { requestId }, ($, e, next) => {
    const key = baseOf(e.element)
    texts.set(key, e.value)
    held = { key, at: 0 }
    return next(e)
  })
  on('ui.scroll', { requestId }, ($, e, next) => {
    const now = Date.now()
    if (!isOnDesktop || e.origin.kind !== 'person') {
      place = e.offset
      return next(e)
    }
    // Where the pane belongs: where it was, or the end of a tree that got shorter.
    const home = Math.min(place, Math.max(0, e.contentRows - e.bodyRows))
    const isLeap = Math.abs(e.offset - home) >= LEAP.rows && now - clickedAt < LEAP.after && now - scrolledAt > LEAP.still
    if (isLeap && now - leaptAt > PARTS) leaptAt = now
    if (isLeap || now - leaptAt < PARTS) {
      place = home
      return next({ ...e, offset: home })
    }
    // A tree that got shorter moves the pane too, and that is not the person scrolling.
    if (home === place) scrolledAt = now
    place = e.offset
    if (held && now >= held.at) free(held.key)
    return next(e)
  })
}

type BoxOf = (props: BoxProps & { children: RenderElement[] }) => RenderElement

/**
 * Readies a drawn pane for the desktop app. A box that scrolls cuts off what sticks out of it, and is never wider than
 * the pane. So where highlighted rows reach past the text, `reach` columns are kept free on both sides, and the text
 * stays where it was on the left.
 */
export function ready(tree: RenderElement, surface: string, Box: BoxOf, reach = 0): RenderElement {
  isOnDesktop = surface === 'desktop'
  if (!isOnDesktop) return tree
  const seen = new Set<string>()
  const walk = (node: Node): Node => {
    if (typeof node === 'string') return node
    const el = node as unknown as Loose
    let props = el.props
    const key = props?.key
    if ((el.type === 'Input' || el.type === 'Button') && typeof key === 'string') {
      seen.add(key)
      if (el.type === 'Input') fields.add(key)
      if (freed?.key === key) {
        props = { ...props, key: freed.name }
        if (el.type === 'Input') {
          if (!('was' in freed)) freed.was = props.value
          delete props.autoFocus
          // The app fills a field anew under a new key, so hand it what was typed, unless the pane has since set it.
          if (freed.text !== undefined && freed.was === props.value) props.value = freed.text
        }
      }
    }
    const children = el.children?.map(walk)
    return { ...el, ...(props ? { props } : {}), ...(children ? { children } : {}) } as unknown as Node
  }
  const drawn = walk(tree) as RenderElement
  for (const key of [...fields]) if (!seen.has(key)) { fields.delete(key); texts.delete(key) }
  if (freed && !seen.has(freed.key)) freed = null
  return Box({
    flexDirection: 'column', overflowX: 'scroll', ...(reach ? { marginLeft: -reach, paddingX: reach } : {}),
    children: [Box({ flexDirection: 'column', width: '100%', children: [drawn] })],
  })
}
