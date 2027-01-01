// Controls and surfaces where the page does not show through: in a hero, a notification or
// a box with a color, in a navbar with a background of its own, and in a light part of a
// dark page or the other way round. What is readable in plain Buefy has to stay readable.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { contrast, launch, shutdown } from './harness.mjs'
import { computes, EACH, LOOKS, MODES, openColumn, readable } from './columns.mjs'

before(launch)
after(shutdown)

const COLORS = ['primary', 'link', 'info', 'success', 'warning', 'danger', 'white', 'light', 'dark', 'black']
// [what, markup with the class t on the text to measure]
const PARTS = {
  button: '<button class="button t">x</button>',
  inverted: '<button class="button is-inverted t">x</button>',
  text: '<button class="button is-text t">x</button>',
  ghost: '<button class="button is-ghost t">x</button>',
  tag: '<span class="tag t">x</span>',
  page: '<nav class="pagination"><a class="pagination-link t" href="#1">1</a></nav>',
  'current page': '<nav class="pagination"><a class="pagination-link is-current t" href="#1">1</a></nav>',
  input: '<input class="input t" value="x">',
  box: '<div class="box"><p class="t">x</p></div>',
  'link in a box': '<div class="box"><a class="t" href="#1">x</a></div>',
  'button in a box': '<div class="box"><button class="button t">x</button></div>',
  'help in a box': '<div class="box"><p class="help is-danger t">x</p></div>',
  card: '<div class="card"><div class="card-content t">x</div></div>',
  message: '<article class="message is-danger"><div class="message-body t">x</div></article>',
  'light notification': '<div class="notification is-info is-light t">x</div>',
  table: '<table class="table"><tbody><tr><td class="t">x</td></tr></tbody></table>',
  'menu item': '<aside class="menu"><ul class="menu-list"><li><a class="t" href="#1">x</a></li></ul></aside>',
  'active menu item': '<aside class="menu"><ul class="menu-list"><li><a class="is-active t" href="#1">x</a></li></ul></aside>'
}
// These show what is behind them, and have the color of the text around them. Where only the
// background is set, that text is up to the app.
const BARE = ['text', 'ghost']
const PLACES = {
  hero: (color, inner) => `<section class="hero is-${color}"><div class="hero-body">${inner}</div></section>`,
  notification: (color, inner) => `<div class="notification is-${color}">${inner}</div>`,
  'box with a background': (color, inner) => `<div class="box has-background-${color}">${inner}</div>`
}

async function measure(look, mode, cases) {
  const { page, close, seen } = await openColumn(look, mode, cases.map(({ html }, i) => `<div id="c${i}">${html}</div>`).join(''))
  try {
    const ratios = {}
    for (const [i, { name }] of cases.entries()) {
      const { text, fill } = await seen(`#c${i} .t`)
      ratios[name] = contrast(text, fill)
    }
    return ratios
  } finally {
    await close()
  }
}

// Less than 4.5:1, and less than in plain Buefy.
async function worse(look, mode, cases) {
  const [plain, ratios] = [await measure(null, mode, cases), await measure(look, mode, cases)]
  return Object.keys(ratios)
    .filter((name) => ratios[name] < Math.min(4.5, plain[name] - 0.05))
    .map((name) => `${name}: ${ratios[name].toFixed(2)}, plain ${plain[name].toFixed(2)}`)
}

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: what lies on a color is readable`, async () => {
    const cases = Object.entries(PLACES).flatMap(([place, wrap]) => COLORS.flatMap((color) => Object.entries(PARTS).filter(([part]) => place !== 'box with a background' || !BARE.includes(part)).map(([part, html]) => ({ name: `${part} in a ${color} ${place}`, html: wrap(color, html) }))))
    assert.deepEqual(await worse(look, mode, cases), [])
  })

  test(`${look}, ${mode}: a part of the page in the other mode is readable`, async () => {
    const other = MODES.find((name) => name !== mode)
    const on = (html) => html.replace(/^<(\w+)/, `<$1 data-theme="${other}"`)
    const cases = Object.entries(PARTS).filter(([part]) => !BARE.includes(part)).flatMap(([part, html]) => [
      ...(/in a box|^box|^card|^message|notification/.test(part) ? [{ name: `${part}, itself ${other}`, html: on(html) }] : []),
      { name: `${part} in a ${other} section`, html: `<section data-theme="${other}">${html}</section>` },
      { name: `${part} in a section with theme-${other}`, html: `<section class="theme-${other}">${html}</section>` }
    ])
    assert.deepEqual(await worse(look, mode, cases), [])
  })

  test(`${look}, ${mode}: a navbar with Bulma's helper for a background is readable`, async () => {
    const colors = COLORS
    const body = colors.map((c) => `<nav class="navbar has-background-${c}" id="n-${c}"><div class="navbar-brand"><a class="navbar-item off" href="#1">x</a><a class="navbar-item is-active on" href="#1">x</a><div class="navbar-item"><button class="button is-text">x</button></div></div></nav>`).join('')
    const { page, close } = await openColumn(look, mode, body)
    try {
      await readable(page, colors.flatMap((c) => ['.off', '.on', '.is-text'].map((part) => `#n-${c} ${part}`)))
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: inverted and text buttons, and a bold panel heading`, async () => {
    const bars = ['primary', 'info', 'danger', 'warning'].map((c) => `<nav class="navbar is-${c}"><div class="navbar-brand"><div class="navbar-item"><button class="button is-text" id="text-${c}">x</button></div></div></nav>`)
    const { page, close } = await openColumn(look, mode, `<button class="button is-inverted" id="inverted">x</button>${bars.join('')}<div class="panel"><div class="panel-heading"><strong id="strong">x</strong></div></div>`)
    try {
      await readable(page, ['#inverted', '#strong', '#text-primary', '#text-info', '#text-danger', '#text-warning'])
      await page.hover('#inverted')
      await readable(page, ['#inverted'])
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: the active tab of is-toggle keeps its fill while it has the focus`, async () => {
    const tabs = '<div class="b-tabs"><nav class="tabs is-toggle"><ul><li class="is-active"><a href="#1" id="tab">One</a></li><li><a href="#2">Two</a></li></ul></nav></div>'
    const { page, close, seen } = await openColumn(look, mode, tabs)
    try {
      const { fill } = await seen('#tab')
      await page.evaluate(() => document.getElementById('tab').focus())
      assert.equal((await seen('#tab')).fill, fill)
      await readable(page, ['#tab'])
    } finally {
      await close()
    }
  })
}

test('compact: an accent and a shadow on :root, .navbar reach the navbar too', async () => {
  const app = ':root, .navbar { --buefy-accent-h: 256; --buefy-accent-s: 60; --buefy-accent-l: 50; --buefy-elevation-2: 0 0 0 7px rgb(1, 2, 3) }'
  const button = '<button class="button is-primary">x</button>'
  for (const look of LOOKS) {
    const { page, close, css } = await openColumn(look, 'light', `<div id="page">${button}</div><nav class="navbar" id="bar"><div class="navbar-brand"><div class="navbar-item">${button}</div></div><div class="navbar-dropdown is-boxed" id="menu">x</div></nav>`, { app })
    try {
      assert.equal(await css('#bar .button', 'backgroundColor'), await css('#page .button', 'backgroundColor'), look)
      await computes(page, [['#menu', 'boxShadow', /rgb\(1, 2, 3\)/]])
    } finally {
      await close()
    }
  }
})

test('glass: a background that an app gives a dialog is what people see', async () => {
  const dialog = '<div class="modal is-active"><div class="modal-background"></div><div class="modal-card" style="height: 300px"></div></div>'
  const { page, close } = await openColumn('glass', 'light', dialog, { app: '.modal-card { background-color: rgb(200, 60, 20) }' })
  try {
    const { x, y } = await page.locator('.modal-card').evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
    const png = (await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 } })).toString('base64')
    const pixel = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
      const context = new OffscreenCanvas(1, 1).getContext('2d')
      context.drawImage(image, 0, 0)
      return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)]
    }, png)
    // The blur rounds.
    assert.ok([200, 60, 20].every((n, i) => Math.abs(n - pixel[i]) <= 2), pixel.join(', '))
  } finally {
    await close()
  }
})

test('glass: a dialog does not hold the fixed parts inside it', async () => {
  const dialog = '<div class="modal is-active"><div class="modal-background"></div><div class="modal-card"><section class="modal-card-body">x<div id="fixed" style="position: fixed; inset: 0"></div></section></div></div>'
  const { page, close } = await openColumn('glass', 'light', dialog)
  try {
    assert.deepEqual(await page.evaluate(() => { const r = document.getElementById('fixed').getBoundingClientRect(); return [r.x, r.y, r.width === innerWidth, r.height === innerHeight] }), [0, 0, true, true])
    assert.match(await page.evaluate(() => getComputedStyle(document.querySelector('.modal-card'), '::before').backdropFilter), /blur/)
  } finally {
    await close()
  }
})
