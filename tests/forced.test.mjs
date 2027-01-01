// Forced colors (Windows contrast themes). Buefy has rules of its own from 3.6 on. Before
// that the kit adds the most important ones; after that it must change nothing.
//
//   BUEFY_DIR=/path/to/buefy-3.6 npm run test:forced
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import postcss from 'postcss'
import { buefyCss, diffSnapshots, launch, openPage, shutdown, snapshot, style, themeCss } from './harness.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

before(launch)
after(shutdown)

// The rules for its color switcher, which came earlier, are not !important.
const buefyHasRules = /SelectedItem\s*!important/.test(buefyCss)

const check = (type, id, on, disabled) =>
  `<label class="${type === 'switch' ? 'switch' : `b-${type} ${type}`}"><input type="${type === 'radio' ? 'radio' : 'checkbox'}" ${on ? 'checked' : ''} ${disabled ? 'disabled' : ''}><span class="check" id="${id}">${type === 'checkbox' ? '<svg viewBox="0 0 1 1"></svg>' : ''}</span></label>`
const controls = (id) => `<button class="button" id="${id}b">B</button> <button class="button is-primary" id="${id}p">B</button> <a class="button is-danger is-outlined" href="#x">B</a>
  <button class="button is-primary is-loading" id="${id}l">B</button> <button class="button is-primary" disabled>B</button> <span class="tag is-warning" id="${id}t">tag</span> <span class="tag">tag</span>
  <span class="tag has-text-danger">tag</span> <input class="input" id="${id}i" value="x"> <strong>strong</strong> <a href="#x">link</a> <span class="has-text-danger">red</span> <span class="has-background-info">blue</span>`
const BODY = `${controls('page-')}<fieldset disabled>${controls('fieldset-')}</fieldset>
  ${['checkbox', 'radio', 'switch'].map((t) => check(t, `${t}-on`, true) + check(t, `${t}-off`) + check(t, `${t}-disabled`, true, true)).join('')}
  <div class="dropdown is-active"><div class="dropdown-content"><a class="dropdown-item is-active" id="item-on" href="#1">A <strong>b</strong></a><a class="dropdown-item" id="item-off" href="#2">B</a><div class="has-link"><a href="#3">C</a></div></div></div>
  <aside class="menu"><ul class="menu-list"><li><a class="is-active" id="menu-on" href="#1">A <span class="icon">i</span></a></li><li><a id="menu-off" href="#2">B</a></li></ul></aside>
  <nav class="navbar"><a class="navbar-item is-active" id="nav-on" href="#1">A</a><a class="navbar-item" id="nav-off" href="#2">B</a></nav>
  <nav class="pagination"><ul class="pagination-list"><li><a class="pagination-link is-current" id="link-on" href="#1">1</a></li><li><a class="pagination-link" id="link-off" href="#2">2</a></li></ul></nav>
  <div class="b-tabs"><nav class="tabs"><ul><li class="is-active"><a id="tab-on" href="#1">A</a></li><li><a id="tab-off" href="#2">B</a></li></ul></nav></div>
  <div class="b-table"><table class="table"><tbody><tr class="is-selected" id="row"><td id="row-on">A ${controls('row-')} ${check('checkbox', 'row-check', true)}</td></tr><tr><td id="row-off">B</td></tr></tbody></table></div>
  <div class="box" id="box">box</div><div class="card" id="card">card</div><div class="notification is-info" id="notification">n <a href="#x">l</a></div><article class="message is-danger" id="message"><div class="message-body">m</div></article>
  <div class="notices" style="position: static"><div class="toast is-success" id="toast">t</div><div class="snackbar">s</div></div>
  <div class="modal is-active" style="position: static"><div class="modal-card" id="dialog"><header class="modal-card-head">h</header><section class="modal-card-body">b</section></div></div>
  <i id="chosen" style="forced-color-adjust: none; color: SelectedItemText; background: SelectedItem">x</i><i id="plain" style="forced-color-adjust: none; color: CanvasText; background: Canvas">x</i>`

const openForced = (css, os = 'light') =>
  openPage(`<!doctype html><html lang="en"><head><style>${buefyCss}</style><style>${css}</style><style>*, ::before, ::after { transition: none !important; animation: none !important }</style></head><body>${BODY}</body></html>`, { os, forcedColors: 'active' })

// What cannot be told apart, or read.
async function problems(css, os) {
  const { page, close } = await openForced(css, os)
  try {
    const at = (id, prop) => style(page, `#${id}`, prop)
    const pair = async (id) => `${await at(id, 'color')} on ${await at(id, 'backgroundColor')}`
    const [chosen, plain] = [await pair('chosen'), await pair('plain')]
    const result = []
    for (const what of ['item', 'menu', 'nav', 'link', 'tab', 'row']) {
      if ((await pair(`${what}-on`)) !== chosen) result.push(`${what}: ${await pair(`${what}-on`)}`)
      if ((await at(`${what}-off`, 'backgroundColor')) === (await at('chosen', 'backgroundColor'))) result.push(`${what} that is not active`)
    }
    // What is inside has the same color, whatever the theme gives it.
    for (const inner of ['#item-on strong', '#menu-on .icon', '#checkbox-on svg', '#row strong', '#row td > a:not(.button)', '#row td > .has-text-danger:not(.tag)', '#row-check svg']) {
      const color = await style(page, inner, 'color')
      if (color !== (await at('chosen', 'color'))) result.push(`${inner}: ${color}`)
    }
    for (const what of ['checkbox', 'radio', 'switch']) {
      const dot = async (state) => `${await at(`${what}-${state}`, 'backgroundColor')} ${await at(`${what}-${state}`, 'borderTopColor')}`
      if ((await dot('on')) === (await dot('off'))) result.push(what)
    }
    for (const id of ['box', 'card', 'notification', 'message', 'toast', 'dialog', 'page-b', 'page-p', 'page-t']) if ((await at(id, 'borderTopWidth')) === '0px') result.push(`edge of ${id}`)
    // What has a background of its own stays in the page's colors inside a selected row.
    for (const id of ['row-t', 'row-i', 'row-p', 'row-b']) {
      if ((await at(id, 'forcedColorAdjust')) !== 'auto') result.push(`${id} left forced colors`)
      if ((await pair(id)) !== plain && (await pair(id)) !== (await pair(id.replace('row', 'page')))) result.push(`${id}: ${await pair(id)}`)
    }
    // No color of a theme shows: a disabled button and a loading one look like any other.
    for (const id of ['fieldset-p', 'page-p']) if ((await at(id, 'forcedColorAdjust')) !== 'auto') result.push(`${id} left forced colors`)
    const spinner = await style(page, '#page-l', 'borderLeftColor', '::after')
    if (spinner === (await at('page-l', 'backgroundColor'))) result.push('spinner')
    assert.notEqual(chosen, plain)
    return result
  } finally {
    await close()
  }
}

test('plain Buefy loses these states, or these rules are no longer needed', { skip: buefyHasRules && 'this Buefy has rules of its own' }, async () => {
  assert.ok((await problems('', 'light')).length >= 10)
})

for (const theme of themeNames) {
  for (const os of ['light', 'dark']) {
    test(`${theme}: every state stays visible and readable (${os})`, async () => {
      assert.deepEqual(await problems(themeCss(theme), os), [])
    })
  }

  test(`${theme}: changes nothing where Buefy has the rules`, { skip: !buefyHasRules && 'NOT CHECKED: the installed Buefy has no rules for forced colors. Set BUEFY_DIR to a build of Buefy 3.6 or later' }, async () => {
    // The theme without the kit's rules for forced colors: what is left has no !important
    // and concerns frosted surfaces only.
    const without = postcss.parse(themeCss(theme))
    let removed = 0
    without.walkAtRules('media', (media) => {
      if (!media.params.includes('forced-colors')) return
      media.walkRules((rule) => {
        if (!/^\.modal-card(:before)?\s*\{|backdrop-filter|is-glass|--bulma-(dropdown-content|datepicker|navbar)-background/.test(rule.toString())) (removed++, rule.remove())
      })
    })
    assert.ok(removed > 10)
    const [a, b] = [await openForced(themeCss(theme)), await openForced(without.toString())]
    try {
      // Buefy leaves the fill of a radio button to the theme. The kit makes a translucent one
      // solid; it lies on the same color, so nothing changes to the eye.
      const solid = /^#radio-\S+ background-color: rgba\(255, 255, 255, [\d.]+\)  !==  rgb\(255, 255, 255\)$/
      assert.deepEqual(diffSnapshots(await snapshot(b.page), await snapshot(a.page), 40).filter((line) => !solid.test(line)), [])
    } finally {
      await a.close()
      await b.close()
    }
  })
}
