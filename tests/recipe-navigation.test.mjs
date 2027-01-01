// Navbar, sidebar and side menu of the kit (src/kit/recipes/_navigation.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { contrast as contrastOf, canEmulateReducedTransparency, launch, shutdown } from './harness.mjs'
import { apart, computes, CUSTOM, EACH, LOOKS, openColumn, readable, tab } from './columns.mjs'

before(launch)
after(shutdown)

const navbar = (id, kind = '') => `<nav class="navbar ${kind}" id="${id}"><div class="navbar-brand"><a class="navbar-item brand" href="#b">Brand</a><a class="navbar-burger" role="button"><span></span><span></span><span></span></a></div>
  <div class="navbar-menu is-active"><div class="navbar-start"><a class="navbar-item is-active on" href="#1">One</a><a class="navbar-item off" href="#2">Two</a>
  <div class="navbar-item has-dropdown is-active"><a class="navbar-link" href="#3">More</a><div class="navbar-dropdown"><a class="navbar-item sub" href="#4">Sub</a><a class="navbar-item is-active sub-on" href="#5">Sub</a></div></div></div>
  <div class="navbar-end"><div class="navbar-item"><button class="button">Help</button> <button class="button is-primary">New</button></div></div></div></nav>`
const MENU = `<aside class="menu"><p class="menu-label">Label</p><ul class="menu-list"><li><a class="is-active on" href="#1">One</a></li><li><a class="off" href="#2">Two</a></li></ul></aside>`
const BODY = `${navbar('bar')}<div style="height: 220px"></div>${navbar('colored', 'is-primary')}<div style="height: 220px"></div>
  <div class="b-sidebar" id="side"><div class="sidebar-content navbar is-static">${MENU}</div></div>
  <div class="b-sidebar" id="over"><div class="sidebar-content navbar is-absolute" style="top: 700px; left: 600px">${MENU.replace('On', 'In')}</div></div>
  <p id="text">The text of the page</p>`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: navbar`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['.brand', '.on', '.off', '.navbar-link', '.sub', '.sub-on', '.button', '.button.is-primary'].map((s) => `#bar ${s}`))
      await readable(page, ['.brand', '.on', '.off', '.navbar-link'].map((s) => `#colored ${s}`))
      const page_ = (await seen('#text')).fill
      const height = await page.evaluate(() => document.querySelector('#bar').getBoundingClientRect().height)
      assert.ok(Math.abs(height - { elevated: 64, fluent: 48, glass: 66, compact: 40 }[look]) < 1.1, `height ${height}`)
      const [bar, layer] = [await seen('#bar'), await seen('#bar', '::before')]
      const on = await seen('#bar .on')
      if (look === 'elevated') assert.ok(bar.shadow !== 'none' && (bar.fill !== page_))
      if (look === 'fluent') assert.deepEqual([bar.fill, bar.shadow], [page_, 'none'])
      if (look === 'compact') apart(bar.fill, 'rgb(255, 255, 255)', 'an inverse bar is dark in both modes', 12)
      if (look === 'glass') {
        await computes(page, [
          ['#bar', 'backgroundColor', 'rgba(0, 0, 0, 0)'],
          ['#bar', 'backdropFilter', 'none'],
          ['#bar', 'backdropFilter', 'blur(24px) saturate(1.6)', '::before'],
          ['#bar', 'top', '12px', '::before'],
          ['#colored', 'backgroundColor', /^rgb\(/, '::before']
        ])
        assert.notEqual(layer.fill, layer.behind)
      }
      // Active: a chip or a bar.
      const chip = look === 'elevated' || look === 'glass'
      assert.equal(on.fill !== on.behind, chip)
      assert.equal(await css('#bar .on', 'content', '::before'), chip ? 'none' : '""')
      if (!chip) {
        assert.equal(await css('#bar .on', 'height', '::before'), look === 'fluent' ? '3px' : '2px')
        apart((await seen('#bar .on', '::before')).fill, on.behind, 'marker')
      }
      for (const item of ['.off', '.sub']) {
        const rest = await seen(`#bar ${item}`)
        await page.hover(`#bar ${item}`)
        assert.notEqual((await seen(`#bar ${item}`)).fill, rest.fill, `${item} under the pointer`)
        await readable(page, [`#bar ${item}`])
      }
      await tab(page, '#bar .off')
      apart(await css('#bar .off', 'outlineColor'), on.behind, 'focus')
      assert.equal((await seen('#colored .on', '::before')).fill, (await seen('#colored .on')).fill, 'a navbar with a color has no marker')
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: sidebar and side menu`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['.on', '.off', '.menu-label'].flatMap((s) => [`#side ${s}`, `#over ${s}`]))
      const [side, page_] = [await seen('#side .sidebar-content'), (await seen('#text')).fill]
      assert.equal(side.fill !== page_, look === 'compact')
      await computes(page, [
        ['#side .sidebar-content', 'boxShadow', 'none'],
        ['#side .sidebar-content', 'borderRightWidth', look === 'compact' ? '1px' : '0px'],
        ['#side .sidebar-content', 'content', look === 'glass' ? '""' : 'none', '::before'],
        ['#over .sidebar-content', 'boxShadow', /rgb/],
        ['#side .on', 'height', { elevated: '44px', fluent: /^3[56]/, glass: /^3[78]/, compact: '28px' }[look]],
        ['#side .on', 'fontWeight', '600'],
        ['#side .on', 'borderRadius', { elevated: '10px', fluent: '4px', glass: '999px', compact: '0px' }[look]],
        ['#side .on', 'content', look === 'fluent' || look === 'compact' ? '""' : 'none', '::before'],
        ['#side .menu-label', 'textTransform', look === 'compact' ? 'uppercase' : 'none']
      ])
      const [on, off] = [await seen('#side .on'), await seen('#side .off')]
      assert.notEqual(on.fill, on.behind, 'active')
      assert.equal(off.fill, off.behind)
      await page.hover('#side .off')
      assert.notEqual((await seen('#side .off')).fill, off.fill, 'hover')
      await readable(page, ['#side .off'])
      assert.match(await css('#over .sidebar-content', 'backgroundColor'), /^rgb\(/, 'what lies on the page is opaque')
    } finally {
      await close()
    }
  })
}

// is-brand and is-pale are colors that the kit does not know.
for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: navbars and sidebars with a color, also one of the app`, async () => {
    const kinds = ['is-primary', 'is-info', 'is-warning', 'is-danger', 'is-brand', 'is-pale']
    const side = (kind) => `<div class="b-sidebar"><div class="sidebar-content navbar is-static ${kind}" id="side-${kind}">x</div></div>`
    const body = kinds.map((kind) => navbar(kind, kind) + '<div style="height: 160px"></div>' + side(kind)).join('')
    // Contrast of every item at rest, under the pointer and pressed.
    const measure = async (name) => {
      const { page, close, seen } = await openColumn(name, mode, body, { before: CUSTOM })
      const ratios = {}
      const note = async (key, selector) => {
        const { text, fill } = await seen(selector)
        ratios[key] = contrastOf(text, fill)
      }
      try {
        for (const kind of kinds) {
          for (const item of ['.brand', '.on', '.off', '.navbar-link', '.sub', '.sub-on', '.button']) {
            const selector = `#${kind} ${item}`
            await note(selector, selector)
            await page.hover(selector)
            await note(`${selector} hovered`, selector)
            await page.mouse.down()
            await note(`${selector} pressed`, selector)
            await page.mouse.up()
          }
          const own = { 'is-brand': 'rgb(122, 31, 122)', 'is-pale': 'rgb(251, 251, 182)' }[kind]
          if (name && own) for (const [what, color] of [['navbar', (await seen(`#${kind} .off`)).behind], ['sidebar', (await seen(`#side-${kind}`)).fill]]) assert.ok(contrastOf(color, own) < 1.02, `${what} ${kind}: ${color}`)
        }
      } finally {
        await close()
      }
      return ratios
    }
    // Buefy's own menus in such a navbar can be hard to read; a look must not make it worse.
    const [plain, ratios] = [await measure(null), await measure(look)]
    assert.deepEqual(Object.keys(ratios).filter((key) => ratios[key] < Math.min(4.5, plain[key] - 0.05)).map((key) => `${key}: ${ratios[key].toFixed(2)}, plain ${plain[key].toFixed(2)}`), [])
  })
}

test('an app changes the sidebar with the selector of Buefy', async () => {
  const app = '.b-sidebar .sidebar-content { background-color: rgb(1, 2, 3); box-shadow: 0 0 1px red }'
  for (const look of LOOKS) {
    const { page, close } = await openColumn(look, 'light', BODY, { app })
    try {
      await computes(page, ['#side', '#over'].flatMap((id) => [[`${id} .sidebar-content`, 'backgroundColor', 'rgb(1, 2, 3)'], [`${id} .sidebar-content`, 'boxShadow', /rgb\(255, 0, 0\)/]]))
    } finally {
      await close()
    }
  }
})

test('a fixed navbar at the bottom and a sidebar on the right are the other way round', async () => {
  for (const look of LOOKS) {
    const side = '<div class="b-sidebar"><div class="sidebar-content navbar is-static is-right" id="right">x</div></div>'
    const { page, close, css } = await openColumn(look, 'light', navbar('bar', 'is-fixed-bottom') + side)
    try {
      if (look === 'glass') await computes(page, [['#bar', 'top', '0px', '::before'], ['#bar', 'bottom', '12px', '::before'], ['#bar', 'paddingBottom', '12px']])
      const line = look === 'compact' ? '1px' : '0px'
      assert.deepEqual([await css('#right', 'borderLeftWidth'), await css('#right', 'borderRightWidth')], [line, '0px'], look)
    } finally {
      await close()
    }
  }
})

test('the open menu of a navbar covers the page on a phone', async () => {
  for (const [look, mode] of EACH) {
    const { page, close, seen } = await openColumn(look, mode, BODY, { viewport: { width: 390, height: 800 } })
    try {
      await readable(page, ['#bar .on', '#bar .off', '#bar .sub', '#colored .off'])
      const box = (s) => page.evaluate((q) => document.querySelector(q).getBoundingClientRect().bottom, s)
      const [bar, menu] = [await box('#bar'), await box('#bar .navbar-menu')]
      assert.ok(bar > menu - 0.5, `${look}: the bar grows with the menu (${bar} and ${menu})`)
      const { fill } = await seen('#bar .navbar-menu')
      assert.ok(fill !== (await seen('#text')).fill || look === 'fluent' || mode === 'dark', look)
    } finally {
      await close()
    }
  }
})

test('people who want less transparency get solid bars', { skip: !canEmulateReducedTransparency }, async () => {
  const { page, close } = await openColumn('glass', 'light', BODY, { reducedTransparency: true })
  try {
    await computes(page, [
      ['#bar', 'backgroundColor', /^rgb\(/, '::before'],
      ['#bar', 'backdropFilter', 'none', '::before'],
      ['#side .sidebar-content', 'backgroundColor', /^rgb\(/, '::before']
    ])
  } finally {
    await close()
  }
})

test('a fixed navbar leaves room for itself and is not see-through', async () => {
  for (const look of LOOKS) {
    const { page, close, seen } = await openColumn(look, 'light', navbar('bar', 'is-fixed-top') + '<p id="text">x</p>', { app: 'html { padding-top: var(--bulma-navbar-height) }' })
    try {
      const [bottom, top] = await page.evaluate(() => [document.querySelector('#bar').getBoundingClientRect().bottom, document.querySelector('#text').getBoundingClientRect().top])
      assert.ok(top >= bottom - 1, `${look}: ${top} under ${bottom}`)
      if (look !== 'glass') assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('#bar')).backgroundColor), /^rgb\(/, look)
      assert.ok(await seen('#bar .on'))
    } finally {
      await close()
    }
  }
})

test('every active item and bar can be seen in forced colors', async () => {
  for (const look of LOOKS) {
    const { page, close, css } = await openColumn(look, 'light', BODY, { forcedColors: 'active' })
    try {
      for (const where of ['#bar', '#side']) assert.notEqual(await css(`${where} .on`, 'backgroundColor'), await css(`${where} .off`, 'backgroundColor'), `${look} ${where}`)
    } finally {
      await close()
    }
  }
})

const FIELDS = `<div class="navbar-item"><strong class="strong">Shop</strong></div><div class="navbar-item"><div class="field"><label class="label">Find</label><div class="control has-icons-left"><input class="input" placeholder="Search"><span class="icon is-left">i</span></div></div><span class="select"><select><option>x</option></select></span></div>`
const bar = (id, kind = '') => `<nav class="navbar ${kind}" id="${id}"><div class="navbar-brand">${FIELDS}</div></nav>`

test('bold text, labels and fields in a navbar are readable, whatever its color', async () => {
  for (const [look, mode] of EACH) {
    const { page, close, seen, css } = await openColumn(look, mode, bar('plain') + bar('primary', 'is-primary') + bar('brand', 'is-brand') + bar('pale', 'is-pale'), { before: CUSTOM })
    try {
      const bars = ['#plain', '#primary', '#brand', '#pale']
      await readable(page, bars.flatMap((id) => [`${id} .strong`, `${id} .label`, `${id} .input`, `${id} select`]))
      for (const id of bars) {
        const input = await seen(`${id} .input`)
        assert.ok(contrastOf(await css(`${id} .input`, 'color', '::placeholder'), input.fill) >= 4.5, `${look}, ${mode}, ${id}: placeholder`)
        // The icon lies on the field.
        assert.ok(contrastOf(await css(`${id} .icon`, 'color'), input.fill) >= 3, `${look}, ${mode}, ${id}: icon`)
        if (look !== 'compact') continue
        assert.ok(Math.max(contrastOf(input.fill, input.behind), contrastOf(input.edge, input.behind)) >= 3, `${mode}, ${id}: the field shows`)
        await tab(page, `${id} .input`)
        assert.equal(await css(`${id} .input`, 'outlineStyle'), 'solid')
        apart(await css(`${id} .input`, 'outlineColor'), input.behind, `${mode}, ${id}: focus`)
      }
    } finally {
      await close()
    }
  }
})

test('compact: a field in the dark navbar of a light page is a light field without a line', async () => {
  const { page, close, css } = await openColumn('compact', 'light', bar('plain') + '<input class="input" id="page">')
  try {
    await computes(page, [['#plain .input', 'backgroundColor', 'rgb(255, 255, 255)'], ['#plain .input', 'borderTopColor', 'rgba(0, 0, 0, 0)']])
    assert.equal(await css('#plain .input', 'color'), await css('#page', 'color'))
  } finally {
    await close()
  }
})

test('the menu of a floating navbar is round on all sides, and its active item is like that of a dropdown', async () => {
  for (const [look, mode] of EACH) {
    const { close, seen, css } = await openColumn(look, mode, `${BODY}<div class="dropdown is-active"><div class="dropdown-menu"><div class="dropdown-content"><a class="dropdown-item is-active" id="item" href="#1">x</a></div></div></div>`)
    try {
      assert.equal((await css('#bar .navbar-dropdown', 'borderTopLeftRadius')) === '0px', look !== 'glass', look)
      if (look === 'glass') assert.equal((await seen('#bar .sub-on')).fill, (await seen('#item')).fill)
      if (look === 'compact' && mode === 'dark') assert.equal((await seen('#bar .sub-on')).fill, (await seen('#item')).fill)
    } finally {
      await close()
    }
  }
})

test("glass: Bulma's helper for a background colors the navbar", async () => {
  const { page, close } = await openColumn('glass', 'light', bar('plain', 'has-background-info'))
  try {
    await computes(page, [['#plain', 'display', 'none', '::before']])
  } finally {
    await close()
  }
})

test('a navbar in a color of Bulma has the fill of that color in the mode of the page', async () => {
  const colors = ['primary', 'link', 'info', 'success', 'warning', 'danger']
  const body = colors.map((c) => `<nav class="navbar is-${c}" id="bar-${c}"><div class="navbar-brand"><a class="navbar-item" href="#1">x</a></div></nav><p class="has-background-${c}" id="fill-${c}">x</p>`).join('')
  for (const [look, mode] of EACH) {
    const { page, close, seen } = await openColumn(look, mode, body)
    try {
      for (const c of colors) {
        const { behind } = await seen(`#bar-${c} .navbar-item`)
        assert.ok(contrastOf(behind, (await seen(`#fill-${c}`)).fill) < 1.02, `${look}, ${mode}, ${c}: ${behind}`)
      }
      await readable(page, colors.map((c) => `#bar-${c} .navbar-item`))
    } finally {
      await close()
    }
  }
})
