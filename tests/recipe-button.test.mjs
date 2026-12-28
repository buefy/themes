// Buttons, pagination and tags of the kit (src/kit/recipes/_button.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, shutdown, contrast } from './harness.mjs'
import { apart, computes, CUSTOM, EACH, MODES, openColumn, readable, tab } from './columns.mjs'

before(launch)
after(shutdown)

const COLORS = ['primary', 'link', 'info', 'success', 'warning', 'danger']
const all = (fn) => COLORS.map(fn).join('')
const BODY = `<div class="card"><div class="card-content">
  <button class="button" id="plain">Plain</button> <button class="button" id="plain-off" disabled>Plain</button>
  ${all((c) => `<button class="button is-${c}" id="${c}">B</button> <button class="button is-${c} is-outlined" id="${c}-outlined">B</button> <button class="button is-${c} is-inverted" id="${c}-inverted">B</button> <button class="button is-${c} is-inverted is-outlined" id="${c}-both">B</button> <a class="tag is-${c}" href="#t" id="tag-${c}-link">tag</a> <button class="button is-${c} is-light" id="${c}-light">B</button> <button class="button is-${c}" id="${c}-off" disabled>B</button>`)}
  <button class="button is-white" id="white">B</button> <button class="button is-black" id="black">B</button> <button class="button is-dark" id="dark">B</button> <button class="button is-light" id="light">B</button>
  <button class="button is-text" id="text">Text</button> <button class="button is-ghost" id="ghost">Ghost</button> <button class="button is-static" id="static">Static</button>
  <button class="button is-brand" id="brand">Brand</button> <a class="button" id="anchor" href="#x">a</a>
  <span class="tag" id="tag">tag</span> <span class="tag is-brand" id="tag-brand">tag</span> ${all((c) => `<span class="tag is-${c}" id="tag-${c}">tag</span> <span class="tag is-${c} is-light" id="tag-${c}-light">tag</span>`)}
  <div class="datepicker"><div class="dropdown-content"><a class="pagination-previous"><span class="icon has-text-primary" id="arrow">x</span></a></div></div>
  <nav class="pagination"><a class="pagination-previous" id="previous" href="#p">p</a><ul class="pagination-list"><li><a class="pagination-link is-current" id="current" href="#1">1</a></li><li><a class="pagination-link" id="page" href="#2">2</a></li></ul></nav>
</div></div>`
// A color of the app's own, as Bulma's $custom-colors builds it.
const BRAND = `.button.is-brand { --bulma-button-h: 300deg; --bulma-button-s: 60%; --bulma-button-l: 30%; --bulma-button-background-l: 30%; --bulma-button-border-l: 30%; --bulma-button-color-l: 100% }
  .tag.is-brand { --bulma-tag-h: 300deg; --bulma-tag-s: 60%; --bulma-tag-background-l: 30%; --bulma-tag-color-l: 100% }`
const RADIUS = { elevated: '14px', fluent: '4px', glass: '999px', compact: '2px' }
const HEIGHT = { elevated: 44, fluent: 32, glass: 38, compact: 28 }

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: buttons`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY, { app: BRAND })
    try {
      const plain = await seen('#plain')
      const flat = look === 'elevated' || look === 'glass'
      await computes(page, [
        ['#plain', 'borderTopWidth', flat ? '0px' : '1px'],
        ['#plain', 'borderRadius', RADIUS[look]],
        ['#primary-outlined', 'borderTopWidth', look === 'elevated' ? /^1(\.5)?px$/ : '1px'],
        ['#primary', 'backgroundImage', look === 'glass' ? /linear-gradient/ : 'none'],
        ['#primary', 'boxShadow', flat ? /rgb/ : /^(none|.*\b0px 0px 0px 0px|.*, 0\).*)$/],
        ['#text', 'boxShadow', /^(none|.*, 0\).*)$/]
      ])
      const height = await page.evaluate(() => document.querySelector('#plain').getBoundingClientRect().height)
      assert.ok(Math.abs(height - HEIGHT[look]) < 1, `height ${height}`)
      if (look === 'elevated') assert.notEqual(plain.fill, plain.behind, 'tonal')
      if (look === 'glass') assert.match(await css('#plain', 'backgroundColor'), /, 0\.\d+\)|\/ 0\.\d+\)/)
      if (look === 'compact') apart(plain.edge, [plain.behind, plain.fill], 'edge of the default button')

      await readable(page, ['#plain', '#anchor', '#text', '#ghost', '#brand', '#white', '#black', '#dark', '#light', '#static', '#current', '#page', '#previous', ...COLORS.flatMap((c) => [`#${c}`, `#${c}-outlined`, `#${c}-light`])])
      // Only the default is translucent.
      for (const id of ['brand', 'white', 'black', 'dark', ...COLORS]) assert.match(await css(`#${id}`, 'backgroundColor'), /^rgb\(/, id)
      assert.equal(await css('#brand', 'backgroundColor'), 'rgb(122, 31, 122)')
      for (const id of ['text', 'ghost', 'primary-outlined']) assert.equal(await css(`#${id}`, 'backgroundColor'), 'rgba(0, 0, 0, 0)', id)
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: buttons under the pointer, pressed, focused and disabled`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      for (const id of ['plain', 'primary', 'warning', 'text', 'ghost', 'primary-outlined']) {
        const rest = await seen(`#${id}`)
        await page.hover(`#${id}`)
        const over = await seen(`#${id}`)
        assert.ok(contrast(over.text, over.fill) >= 4.5, `${id} hovered: ${contrast(over.text, over.fill)}`)
        if (id === 'plain' || id === 'primary') assert.notEqual(over.fill + over.shadow, rest.fill + rest.shadow, `${id} reacts`)
        if (id === 'plain') assert.equal(await css('#plain', 'transform'), look === 'elevated' ? 'matrix(1, 0, 0, 1, 0, -1)' : 'none')
        await page.mouse.down()
        const down = await seen(`#${id}`)
        assert.ok(contrast(down.text, down.fill) >= 4.5, `${id} pressed: ${contrast(down.text, down.fill)}`)
        if (id === 'plain') assert.equal(await css('#plain', 'transform'), { elevated: 'matrix(0.98, 0, 0, 0.98, 0, 0)', glass: 'matrix(0.96, 0, 0, 0.96, 0, 0)' }[look] ?? 'none')
        await page.mouse.up()
        await page.mouse.move(0, 0)
      }
      for (const id of COLORS.flatMap((c) => [`${c}-inverted`, `${c}-both`, `tag-${c}-link`])) {
        const { fill, shadow } = await seen(`#${id}`)
        await page.hover(`#${id}`)
        assert.notEqual((await seen(`#${id}`)).fill + (await seen(`#${id}`)).shadow, fill + shadow, `${id} reacts`)
        await readable(page, [`#${id}`])
        await page.mouse.down()
        await readable(page, [`#${id}`])
        await page.mouse.up()
      }
      await page.hover('#ghost')
      assert.match(await css('#ghost', 'textDecoration'), look === 'compact' ? /^underline/ : /^none/)
      await page.mouse.move(0, 0)
      apart(await css('#arrow', 'color'), (await seen('#arrow')).behind, 'arrow of a datepicker')
      await tab(page, '#plain')
      const outline = await css('#plain', 'outlineColor')
      assert.notEqual(await css('#plain', 'outlineStyle'), 'none')
      apart(outline, (await seen('#plain')).behind, 'focus ring')
      if (look === 'fluent' || look === 'glass') assert.match(await css('#plain', 'boxShadow'), /0px 0px 0px [12]px$/, 'second ring')

      // Faint and otherwise the same, or gray.
      const gray = look === 'fluent' || look === 'compact'
      assert.equal(await css('#primary-off', 'opacity'), gray ? '1' : '0.4')
      assert.equal((await seen('#primary-off')).fill === (await seen('#danger-off')).fill, gray)
      assert.equal(await css('#plain-off', 'transform'), 'none')
      if (!gray) assert.equal((await seen('#plain-off')).fill, (await seen('#plain')).fill, 'a faint button keeps its fill')
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: tags`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY, { app: BRAND })
    try {
      await readable(page, ['#tag', '#tag-brand', ...COLORS.flatMap((c) => [`#tag-${c}`, `#tag-${c}-light`])])
      assert.equal(await css('#tag', 'borderRadius'), { elevated: '999px', fluent: '4px', glass: '999px', compact: '2px' }[look])
      const lined = look === 'fluent' || look === 'compact'
      for (const id of ['tag', 'tag-info-light']) {
        const { ring, behind } = await seen(`#${id}`)
        assert.equal(ring !== behind, lined, `line of ${id}: ${ring}`)
      }
      // The line has its meaning in compact only, where the fill is that of the card.
      if (look === 'compact') apart((await seen('#tag-danger-light')).ring, (await seen('#tag-danger-light')).behind, 'line of a tag', 2.9)
      assert.equal(await css('#tag-brand', 'backgroundColor'), 'rgb(122, 31, 122)')
      assert.equal((await seen('#tag-primary')).ring, (await seen('#tag-primary')).behind, 'a filled tag has no line')
    } finally {
      await close()
    }
  })
}

test('an app that sets a variable of Bulma or a rule of its own gets it', async () => {
  const app = `.button { --bulma-button-background-l: 20%; --bulma-button-color-l: 100% } .tag { background-color: red; box-shadow: none } #page { background: blue }`
  for (const look of ['elevated', 'glass', 'compact']) {
    const { page, close, css } = await openColumn(look, 'light', BODY, { app })
    try {
      assert.match(await css('#plain', 'backgroundColor'), /^rgb\(/, `${look}: opaque`)
      await readable(page, ['#plain'])
      await computes(page, [
        ['#tag', 'backgroundColor', 'rgb(255, 0, 0)'],
        ['#tag', 'boxShadow', 'none'],
        ['#page', 'backgroundColor', 'rgb(0, 0, 255)']
      ])
    } finally {
      await close()
    }
  }
})

test('a bright accent stays readable on tonal buttons and as an outline', async () => {
  for (const mode of ['light', 'dark']) {
    const change = 'map.set($look, accent, (light: hsl(50, 100%, 60%), dark: hsl(50, 100%, 60%)))'
    const { page, close } = await openColumn('elevated', mode, BODY, { change })
    try {
      await readable(page, ['#plain', '#primary', '#primary-outlined', '#text'])
    } finally {
      await close()
    }
  }
})

test("without an accent, the look uses the app's own primary", async () => {
  const change = 'map.merge(map.set($look, accent, none), (states: map.merge(map.get($look, states), (focus-color: (light: text, dark: text)))))'
  const { page, close, css } = await openColumn('elevated', 'light', BODY, { change, app: ':root { --bulma-primary-h: 0deg; --bulma-primary-s: 100% }' })
  try {
    const [r, g, b] = (await css('#plain', 'color')).match(/\d+/g).map(Number)
    assert.ok(r > g + 40 && r > b + 40, `red text, not ${r} ${g} ${b}`)
    await readable(page, ['#plain'])
  } finally {
    await close()
  }
})

test('a disabled page button is the enabled one, faint', async () => {
  const body = '<nav class="pagination"><a class="pagination-previous" id="on" href="#1">a</a><a class="pagination-previous is-disabled" id="off">a</a><button class="pagination-next" id="button" disabled>a</button><ul class="pagination-list"></ul></nav>'
  for (const [look, mode] of EACH) {
    const { page, close, css } = await openColumn(look, mode, body)
    try {
      for (const prop of ['backgroundColor', 'borderTopColor', 'borderTopWidth', 'color']) {
        for (const id of ['#off', '#button']) assert.equal(await css(id, prop), await css('#on', prop), `${look}, ${mode}: ${id} ${prop}`)
      }
      if (look === 'glass') assert.equal(await css('#off', 'boxShadow'), await css('#on', 'boxShadow'))
      await computes(page, [['#off', 'opacity', '0.5'], ['#button', 'opacity', '0.5']])
    } finally {
      await close()
    }
  }
})

test('glass: a danger button is red with white text in both modes', async () => {
  for (const mode of MODES) {
    const { page, close, seen } = await openColumn('glass', mode, '<button class="button is-danger" id="danger">Delete</button>')
    try {
      const check = async (state) => {
        const { text, fill } = await seen('#danger')
        assert.equal(text, 'rgb(255, 255, 255)', state)
        assert.ok(contrast(text, fill) >= 4.5, `${state}: ${contrast(text, fill).toFixed(2)}`)
      }
      await check('at rest')
      await page.hover('#danger')
      await check('under the pointer')
      await tab(page, '#danger')
      await check('with the focus')
    } finally {
      await close()
    }
  }
})

test("a disabled button in a color of the app's own is as gray as the others", async () => {
  for (const [look, mode] of EACH.filter(([look]) => look === 'fluent' || look === 'compact')) {
    const { close, seen } = await openColumn(look, mode, ['primary', 'brand', 'pale'].map((c) => `<button class="button is-${c}" id="${c}" disabled>x</button>`).join(''), { before: CUSTOM })
    try {
      for (const id of ['#brand', '#pale']) for (const key of ['text', 'fill']) assert.equal((await seen(id))[key], (await seen('#primary'))[key], `${look}, ${mode}: ${id} ${key}`)
    } finally {
      await close()
    }
  }
})

test('a disabled text button has no fill', async () => {
  const kinds = ['is-text', 'is-ghost', 'is-brand is-text', 'is-brand is-ghost']
  const body = kinds.map((kind, i) => `<button class="button ${kind}" id="k${i}" disabled>x</button> <fieldset disabled><button class="button ${kind}" id="f${i}">x</button></fieldset>`).join('')
  for (const [look, mode] of EACH.filter(([look]) => look === 'fluent' || look === 'compact')) {
    const { page, close, seen } = await openColumn(look, mode, body, { before: CUSTOM })
    try {
      await computes(page, kinds.flatMap((_, i) => [`#k${i}`, `#f${i}`]).map((id) => [id, 'backgroundImage', 'none']))
      // Not #f1: Bulma gives a ghost button in a disabled fieldset a gray fill.
      for (const id of ['#k0', '#f0', '#k1']) {
        const { fill, behind } = await seen(id)
        assert.equal(fill, behind, `${look}, ${mode}: ${id}`)
      }
    } finally {
      await close()
    }
  }
})

test('a disabled button with a plain class of the app keeps the fill of that class', async () => {
  const body = `<button class="button mine" id="mine" disabled>x</button> <fieldset disabled><button class="button mine" id="inside">x</button></fieldset>
    <button class="button other" id="other" disabled>x</button> <button class="button" id="plain" disabled>x</button>`
  const app = `.mine[disabled], fieldset[disabled] .mine { background-color: #7957d5; color: #fff } .other { background-color: #7957d5 }`
  for (const [look, mode] of EACH.filter(([look]) => look === 'fluent' || look === 'compact')) {
    const { page, close, seen } = await openColumn(look, mode, body, { app })
    try {
      for (const id of ['#mine', '#inside']) {
        const { text, fill } = await seen(id)
        assert.deepEqual([text, fill], ['rgb(255, 255, 255)', 'rgb(121, 87, 213)'], `${look}, ${mode}: ${id}`)
      }
      await computes(page, ['#mine', '#inside', '#other', '#plain'].map((id) => [id, 'backgroundImage', 'none']))
      // Without a rule for the disabled state, Bulma's gray stays.
      assert.equal((await seen('#other')).fill, (await seen('#plain')).fill, `${look}, ${mode}`)
    } finally {
      await close()
    }
  }
})
