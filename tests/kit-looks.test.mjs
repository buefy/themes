// The kit in a browser, with looks that exist only for these tests (tests/fixtures).
// What a published theme promises is in the tests of the themes.
import { describe, test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { compileSass } from './helpers.mjs'
import { buefyCss, contrast, diffSnapshots, launch, open, openPage, shutdown, snapshot, style } from './harness.mjs'

before(launch)
after(shutdown)

const USE = '@use "sass:map"; @use "src/kit"; @use "tests/fixtures/looks";'
const LOOKS = ['dense', 'slight']
const css = {
  nothing: compileSass(`${USE} @include kit.theme(());`),
  dense: compileSass(`${USE} @include kit.theme(looks.$dense);`),
  slight: compileSass(`${USE} @include kit.theme(looks.$slight);`),
  // One stylesheet for both, chosen with data-buefy-theme.
  both: compileSass(`${USE} @include kit.themes(("dense": looks.$dense, "slight": looks.$slight));`),
  night: compileSass(`${USE} @include kit.theme(looks.$dense, $dark-themes: ("night",));`)
}
const STILL = '* { transition: none !important }'
const page = (body, sheets, htmlAttrs = '', options) =>
  openPage(`<!doctype html><html lang="en" ${htmlAttrs}><head>${[buefyCss, ...sheets, STILL].map((s) => `<style>${s}</style>`).join('')}</head><body>${body}</body></html>`, options)

const MODES = []
for (const os of ['light', 'dark']) for (const attrs of ['', 'data-theme="light"', 'data-theme="dark"']) MODES.push([`${os} system${attrs && `, ${attrs}`}`, os, attrs])

const snap = async (options) => {
  const { page, close } = await open(options)
  try {
    return await snapshot(page)
  } finally {
    await close()
  }
}

describe('same result on every way to load a look', { concurrency: 3 }, () => {
  for (const [label, os, attrs] of MODES) {
    test(`a look that says nothing changes nothing, and neither do looks that are not chosen (${label})`, async () => {
      const plain = await snap({ os, htmlAttrs: attrs })
      assert.deepEqual(diffSnapshots(plain, await snap({ css: css.nothing, os, htmlAttrs: attrs })), [])
      assert.deepEqual(diffSnapshots(plain, await snap({ css: css.both, os, htmlAttrs: attrs })), [])
    })
    for (const look of LOOKS) {
      test(`${look}: chosen by attribute equals standalone (${label})`, async () => {
        const standalone = await snap({ css: css[look], os, htmlAttrs: attrs })
        assert.deepEqual(diffSnapshots(standalone, await snap({ css: css.both, os, htmlAttrs: `${attrs} data-buefy-theme="${look}"` })), [])
      })
    }
  }
})

test('switching between looks while the page is open equals a fresh page each time', async () => {
  const expected = { none: await snap({}) }
  for (const look of LOOKS) expected[look] = await snap({ css: css[look] })
  assert.ok(diffSnapshots(expected.dense, expected.slight, Infinity).length > 1000, 'the two looks must differ')
  const { page, close } = await open({ css: css.both })
  try {
    for (const look of ['dense', 'slight', 'dense', null, 'slight', null]) {
      await page.evaluate((n) => (n ? document.documentElement.setAttribute('data-buefy-theme', n) : document.documentElement.removeAttribute('data-buefy-theme')), look)
      assert.deepEqual(diffSnapshots(expected[look ?? 'none'], await snapshot(page)), [], `after ${look}`)
    }
  } finally {
    await close()
  }
})

// --- an app overrides a look ----------------------------------------------------

const APP = `:root { --buefy-accent-h: 320; --buefy-accent-s: 80; --buefy-accent-l: 40; --bulma-radius: 0px; --buefy-elevation-1: 0 0 0 3px red }
  .button { --bulma-button-weight: 800 } .box { --bulma-box-padding: 7px }`
const APP_BODY = '<div class="box">box</div><button class="button is-primary">Save</button><input class="input">'

for (const [label, sheets, attrs] of [
  ['standalone', [css.dense, APP], ''],
  ['chosen by attribute', [css.both, APP], 'data-buefy-theme="dense"'],
  ['chosen by attribute, forced dark', [css.both, APP], 'data-buefy-theme="dense" data-theme="dark"']
]) {
  test(`ordinary selectors of the app win over the look (${label})`, async () => {
    const { page: p, close } = await page(APP_BODY, sheets, attrs)
    try {
      assert.equal(await style(p, '.button', 'backgroundColor'), 'rgb(184, 20, 129)')
      assert.equal(await style(p, '.button', 'fontWeight'), '800')
      assert.equal(await style(p, '.input', 'borderRadius'), '0px')
      assert.equal(await style(p, '.box', 'paddingTop'), '7px')
      assert.match(await style(p, '.box', 'boxShadow'), /rgb\(255, 0, 0\) 0px 0px 0px 3px/)
    } finally {
      await close()
    }
  })
}

test('a token wins wherever the app sets it, also before Buefy', async () => {
  const { page: p, close } = await openPage(
    `<!doctype html><html lang="en"><head><style>:root { --buefy-elevation-1: 0 0 0 3px red }</style><style>${buefyCss}</style><style>${css.dense}</style></head><body><div class="box">box</div></body></html>`
  )
  try {
    assert.match(await style(p, '.box', 'boxShadow'), /0px 0px 0px 3px/)
  } finally {
    await close()
  }
})

// --- light and dark -------------------------------------------------------------

const NESTED = `<div class="box" id="a">a</div>
  <div class="theme-dark"><div class="box" id="b">b <button class="button is-primary" id="bb">x</button></div>
    <div data-theme="light"><div class="box" id="c">c <button class="button is-primary" id="cb">x</button></div></div></div>
  <div data-theme="ocean"><div class="box" id="d">d</div></div>`
const LIGHT = { box: 'rgb(255, 255, 255)', shadow: /rgb\(255, 0, 0\)/, fill: 'rgb(92, 31, 122)' }
const DARK = { box: 'rgb(31, 28, 25)', shadow: /rgb\(0, 0, 255\)/, fill: 'rgb(214, 173, 235)' }

async function expectMode(p, id, mode) {
  assert.equal(await style(p, `#${id}`, 'backgroundColor'), mode.box, id)
  assert.match(await style(p, `#${id}`, 'boxShadow'), mode.shadow, id)
}

for (const [label, sheet, attrs] of [['standalone', css.dense, ''], ['chosen by attribute', css.both, 'data-buefy-theme="dense"']]) {
  test(`parts of the page in another mode (${label})`, async () => {
    const { page: p, close } = await page(NESTED, [sheet], attrs)
    try {
      await expectMode(p, 'a', LIGHT)
      await expectMode(p, 'b', DARK)
      await expectMode(p, 'c', LIGHT)
      await expectMode(p, 'd', LIGHT)
      assert.equal(await style(p, '#bb', 'backgroundColor'), DARK.fill)
      assert.equal(await style(p, '#cb', 'backgroundColor'), LIGHT.fill)
    } finally {
      await close()
    }
  })
}

test('the system decides only while nothing was chosen', async () => {
  for (const [attrs, mode, sheet] of [
    ['', DARK, css.dense],
    ['data-theme="light"', LIGHT, css.dense],
    ['class="theme-light"', LIGHT, css.dense],
    ['data-theme="ocean"', LIGHT, css.dense],
    ['data-theme="ocean" class="theme-dark"', DARK, css.dense],
    ['data-theme="night"', LIGHT, css.dense],
    ['data-theme="night"', DARK, css.night]
  ]) {
    const { page: p, close } = await page(NESTED, [sheet], attrs, { os: 'dark' })
    try {
      await expectMode(p, 'a', mode)
    } finally {
      await close()
    }
  }
})

test('an own theme in a dark system looks exactly like light, and an own dark theme like dark', async () => {
  const at = (sheet, os, attrs) => snap({ css: sheet, os, htmlAttrs: attrs })
  const same = (a, b) => {
    const strip = (s) => s.map((el) => ({ ...el, props: Object.fromEntries(Object.entries(el.props).filter(([p]) => !p.includes('--'))) }))
    assert.deepEqual(diffSnapshots(strip(a), strip(b)), [])
  }
  for (const look of LOOKS) same(await at(css[look], 'light', ''), await at(css[look], 'dark', 'data-theme="ocean"'))
  same(await at(css.night, 'light', 'data-theme="dark"'), await at(css.night, 'light', 'data-theme="night"'))
})

test('what a look decides in light mode only does not stay in dark mode', async () => {
  const body = '<p class="menu"><span class="menu-label" id="m">Label</span></p><div class="theme-dark"><p class="menu"><span class="menu-label" id="n">Label</span></p></div>'
  const plain = await page(body, [], '', { os: 'dark' })
  const { page: p, close } = await page(body, [css.slight], '', { os: 'dark' })
  try {
    for (const id of ['#m', '#n']) assert.equal(await style(p, id, 'color'), await style(plain.page, id, 'color'))
  } finally {
    await close()
    await plain.close()
  }
})

// --- accent, islands, forced colors -----------------------------------------------

test('with outlined: text, any accent gives readable outlined buttons', async () => {
  for (const mode of ['light', 'dark']) {
    const { page: p, close } = await page('<button class="button is-primary is-outlined">Save</button>', [css.dense], `data-theme="${mode}"`)
    try {
      const rows = await p.evaluate(() => {
        const rows = []
        const root = document.documentElement
        for (let h = 0; h < 360; h += 30) for (const s of [0, 100]) for (const l of [10, 40, 60, 90]) {
          for (const [k, v] of Object.entries({ h, s, l })) root.style.setProperty(`--buefy-accent-${k}`, v)
          rows.push([`${h} ${s} ${l}`, getComputedStyle(document.querySelector('.button')).color, getComputedStyle(root).backgroundColor])
        }
        return rows
      })
      for (const [accent, text, bg] of rows) assert.ok(contrast(text, bg) >= 4.5, `${mode}, accent ${accent}: ${contrast(text, bg).toFixed(2)}`)
    } finally {
      await close()
    }
  }
})

test('controls in an inverse bar are readable with no rule of their own', async () => {
  const bar = compileSass(`${USE} @include kit.theme(looks.$dense); @include kit.island(looks.$dense, dark, ".navbar"); .navbar { --bulma-navbar-background-color: var(--buefy-surface-page) }`)
  const scoped = compileSass(`${USE} @include kit.themes(("dense": looks.$dense)); @include kit.island(looks.$dense, dark, ".navbar", "dense"); .navbar { --bulma-navbar-background-color: var(--buefy-surface-page) }`)
  const controls = (id) => `<button class="button is-primary" id="${id}p">Save</button> <button class="button" id="${id}d">Cancel</button> <input class="input" id="${id}i" value="search">`
  const body = `<nav class="navbar" id="bar"><a class="navbar-item" id="link" href="#x">Home</a>${controls('b')}</nav>${controls('q')}`
  for (const [sheet, attrs] of [[bar, ''], [scoped, 'data-buefy-theme="dense"']]) {
    const { page: p, close } = await page(body, [sheet], attrs)
    try {
      const at = (id, prop) => style(p, `#${id}`, prop)
      const background = await at('bar', 'backgroundColor')
      assert.equal(background, 'rgb(23, 20, 18)')
      for (const [what, a, b, min] of [
        ['primary on the bar', await at('bp', 'backgroundColor'), background, 3],
        ['text of primary', await at('bp', 'color'), await at('bp', 'backgroundColor'), 4.5],
        ['text of the default button', await at('bd', 'color'), await at('bd', 'backgroundColor'), 4.5],
        ['text of the input', await at('bi', 'color'), await at('bi', 'backgroundColor'), 4.5],
        ['edge of the input', await at('bi', 'borderTopColor'), background, 3],
        ['link', await at('link', 'color'), background, 4.5]
      ]) assert.ok(contrast(a, b) >= min, `${what}: ${contrast(a, b).toFixed(2)}:1`)
      assert.equal(await at('qp', 'backgroundColor'), LIGHT.fill, 'the page around the bar stays light')
    } finally {
      await close()
    }
  }
})

test('forced colors: every state stays visible', async () => {
  const check = (id, type, on) => `<label class="${type === 'switch' ? 'switch' : `b-${type} ${type}`}"><input type="${type === 'radio' ? 'radio' : 'checkbox'}" ${on ? 'checked' : ''}><span class="check" id="${id}"></span></label>`
  const body = `<button class="button is-primary" id="on1">A</button><button class="button is-small" id="off1">B</button>
    ${check('on2', 'checkbox', true)}${check('off2', 'checkbox')}${check('on3', 'switch', true)}${check('off3', 'switch')}${check('on4', 'radio', true)}${check('off4', 'radio')}
    <div class="dropdown is-active"><div class="dropdown-content"><a class="dropdown-item is-active" id="on5" href="#1">A</a><a class="dropdown-item" id="off5" href="#2">B</a></div></div>
    <table class="table"><tbody><tr class="is-selected" id="on6"><td id="cell">A</td></tr><tr id="off6"><td>B</td></tr></tbody></table><div class="box">box</div>
    <i id="pair" style="forced-color-adjust: none; color: HighlightText; background: Highlight">x</i>`
  const lost = async (sheets) => {
    const { page: p, close } = await page(body, sheets, '', { forcedColors: 'active' })
    try {
      const result = []
      for (const [n, what] of [[1, 'filled button'], [2, 'checked box'], [3, 'switch'], [4, 'radio'], [5, 'active item'], [6, 'selected row']]) {
        if ((await style(p, `#on${n}`, 'backgroundColor')) === (await style(p, `#off${n}`, 'backgroundColor'))) result.push(what)
      }
      if ((await style(p, '.box', 'borderTopWidth')) === '0px') result.push('edge of a box')
      // The system's own pair. Its contrast is up to the user: Firefox's stand-in has 2.9:1.
      const pair = async (id) => `${await style(p, id, 'color')} on ${await style(p, id, 'backgroundColor')}`
      for (const id of ['#on1', '#on5', '#cell']) if ((await pair(id)) !== (await pair('#pair'))) result.push(`text of ${id}`)
      return result
    } finally {
      await close()
    }
  }
  assert.ok((await lost([])).length >= 5, 'plain Buefy loses most of them, or these rules are no longer needed')
  for (const look of ['nothing', ...LOOKS]) assert.deepEqual(await lost([css[look]]), [], look)
})
