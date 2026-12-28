// Navbar, sidebar and side menu of the kit (src/kit/recipes/_navigation.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { canEmulateReducedTransparency, launch, shutdown } from './harness.mjs'
import { apart, computes, EACH, LOOKS, openColumn, readable, tab } from './columns.mjs'

before(launch)
after(shutdown)

const navbar = (id, kind = '') => `<nav class="navbar ${kind}" id="${id}"><div class="navbar-brand"><a class="navbar-item brand" href="#b">Brand</a><a class="navbar-burger" role="button"><span></span><span></span><span></span></a></div>
  <div class="navbar-menu is-active"><div class="navbar-start"><a class="navbar-item is-active on" href="#1">One</a><a class="navbar-item off" href="#2">Two</a>
  <div class="navbar-item has-dropdown is-active"><a class="navbar-link" href="#3">More</a><div class="navbar-dropdown"><a class="navbar-item sub" href="#4">Sub</a><a class="navbar-item is-active sub-on" href="#5">Sub</a></div></div></div>
  <div class="navbar-end"><div class="navbar-item"><button class="button">Help</button> <button class="button is-primary">New</button></div></div></div></nav>`
const MENU = `<aside class="menu"><p class="menu-label">Label</p><ul class="menu-list"><li><a class="is-active on" href="#1">One</a></li><li><a class="off" href="#2">Two</a></li></ul></aside>`
const BODY = `${navbar('bar')}<div style="height: 220px"></div>${navbar('colored', 'is-primary')}<div style="height: 220px"></div>
  <div class="b-sidebar" id="side"><div class="sidebar-content navbar is-static">${MENU}</div></div>
  <div class="b-sidebar" id="over"><div class="sidebar-content is-absolute" style="top: 700px; left: 600px">${MENU.replace('On', 'In')}</div></div>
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
          ['#colored', 'backdropFilter', 'none', '::before']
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
      await page.hover('#bar .off')
      await readable(page, ['#bar .off'])
      await tab(page, '#bar .off')
      apart(await css('#bar .off', 'outlineColor'), on.behind, 'focus')
      assert.equal(await css('#colored .on', 'content', '::before'), 'none', 'a navbar with a color keeps its marker')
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
