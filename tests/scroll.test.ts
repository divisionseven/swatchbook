import { expect, test } from 'claude-code/testing'
import type { RenderElement } from 'claude-code'
import { drawnAs, freeScroll, ready } from '../hooks/scroll'

type Any = Record<string, unknown>
type Hook = ($: unknown, e: Any, next: (e: Any) => unknown) => unknown

const make = (type: string) => ({ children = [], ...props }: Any) => ({ type, props, children }) as unknown as RenderElement
const Box = make('Box') as never
const button = (key: string) => make('Button')({ key })
const field = (value?: string) => make('Input')({ key: 'find', autoFocus: true, ...(value === undefined ? {} : { value }) })
const draw = (surface: string, ...children: RenderElement[]) => ready(make('Box')({ children }), surface, Box)

function find(tree: RenderElement, type: string): Any[] {
  const el = tree as unknown as { type: string; props: Any; children?: RenderElement[] }
  return [...(el.type === type ? [el.props] : []), ...(el.children ?? []).flatMap(c => find(c, type))]
}
const keys = (tree: RenderElement) => find(tree, 'Button').map(p => p.key)

const hooks: Record<string, Hook> = {}
freeScroll(((event: string, _: unknown, hook: Hook) => { hooks[event] = hook }) as never, 'pane')
const send = (event: string, e: Any) => hooks[event]?.({}, e, x => x)
/** The keyboard reaches a button long before it presses it, so no focus comes just ahead of the press. */
const pressByKeyboard = (element: string) => send('ui.press', { element })
const move = (offset: number, contentRows = 200, kind = 'person') => (send('ui.scroll', { origin: { kind }, offset, bodyRows: 60, contentRows }) as { offset: number }).offset
const scroll = (kind = 'person') => move(0, 200, kind)
const wait = (ms: number) => { const end = Date.now() + ms; while (Date.now() < end); }

test('a clicked button lets go of focus at once', () => {
  draw('desktop', button('a'), button('b'))
  send('ui.focus', { element: 'a' })
  send('ui.press', { element: 'a' })
  const name = drawnAs('a')
  expect(name === 'a').toBe(false)
  expect(keys(draw('desktop', button('a'), button('b')))).toEqual([name, 'b'])
  draw('desktop')
})

test('a button pressed from the keyboard lets go at the first scroll, and only then', () => {
  draw('desktop', button('k'), button('b'))
  pressByKeyboard('k')
  expect(keys(draw('desktop', button('k'), button('b')))).toEqual(['k', 'b'])
  scroll('plugin')
  expect(keys(draw('desktop', button('k'), button('b')))).toEqual(['k', 'b'])
  scroll()
  const name = drawnAs('k')
  expect(name === 'k').toBe(false)
  scroll()
  expect(keys(draw('desktop', button('k'), button('b')))).toEqual([name, 'b'])
  // Pressed again under its new key, it lets go again.
  pressByKeyboard(name)
  scroll()
  expect([name, 'k'].includes(drawnAs('k'))).toBe(false)
  // Once gone from the pane, it comes back as it was.
  draw('desktop', button('b'))
  expect(drawnAs('k')).toBe('k')
})

test('moving to another button with the keyboard keeps focus while the pane scrolls', () => {
  draw('desktop', button('k'), button('b'))
  pressByKeyboard('k')
  send('ui.focus', { element: 'b' })
  scroll()
  expect(keys(draw('desktop', button('k'), button('b')))).toEqual(['k', 'b'])
})

test('a field lets go too, and keeps what was typed', () => {
  draw('desktop', field())
  send('ui.input', { element: 'find', value: 'half a mess' })
  scroll()
  const [drawn] = find(draw('desktop', field()), 'Input')
  expect([drawn?.key, drawn?.value, drawn?.autoFocus]).toEqual([drawnAs('find'), 'half a mess', undefined])
  // What the pane sets itself still wins.
  expect(find(draw('desktop', field('')), 'Input')[0]?.value).toBe('')
  draw('desktop')
})

test('only the desktop app gets the outer box that cannot take focus', () => {
  const { props } = draw('desktop', button('a')) as unknown as { props: Any }
  expect(props.overflowX).toBe('scroll')
  for (const surface of ['terminal', 'vscode', 'mobile']) {
    const plain = draw(surface, button('a')) as unknown as { props: Any }
    expect(plain.props.overflowX).toBe(undefined)
    send('ui.press', { element: 'a' })
    scroll()
    expect(drawnAs('a')).toBe('a')
  }
})

test('a leap right after a click is undone, and a person can still scroll', () => {
  draw('desktop', button('a'))
  move(100, 200, 'plugin')
  wait(130)
  send('ui.press', { element: 'a' })
  // In two parts, as the app does it.
  expect([move(75), move(66)]).toEqual([100, 100])
  wait(160)
  // Small steps, then a fling.
  expect([move(98), move(95), move(80), move(60)]).toEqual([98, 95, 80, 60])
})

test('a pane that gets shorter stops at its new end, not above it', () => {
  move(140, 200, 'plugin')
  wait(130)
  send('ui.press', { element: 'a' })
  expect([move(90, 150), move(65, 150)]).toEqual([90, 90])
  wait(160)
  expect(move(88, 150)).toBe(88)
})
