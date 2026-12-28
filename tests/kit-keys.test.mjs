// Every key of a look changes something on the page. A key without an effect would be a
// lie in the API, and a rule that lost its selector would go unnoticed.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { compileSass, evaluateSass } from './helpers.mjs'
import { buefyCss, launch, openPage, shutdown } from './harness.mjs'

before(launch)
after(shutdown)

const USE = '@use "sass:map"; @use "src/kit"; @use "tests/fixtures/looks";'

// Each key of the complete fixture look is taken out on its own; the page must then look
// different.
const KEYS = evaluateSass('meta.inspect(keys(looks.$dense))', `${USE} @function keys($map, $path: "") { $all: ""; @each $k, $v in $map { @if meta.type-of($v) == map { $all: $all + keys($v, "#{$path}#{$k} "); } @else { $all: $all + "#{$path}#{$k};"; } } @return $all; }`)
  .replace(/^\W+|\W+$/g, '')
  .split(/\W*;\W*/)
// These need another setup than the page below.
const ELSEWHERE = {
  'density coarse-control-height': 'needs a touch screen',
  'motion enter': 'a token for apps; no rule reads it'
}
// What taking a key out means where null is not the answer, or where another key needs it.
const WITHOUT = {
  'palette neutral': { 'palette neutral': 'null', 'palette grays': 'bulma' },
  'palette grays': { 'palette grays': 'bulma' },
  'palette outlined': { 'palette outlined': 'fill' },
  'accent light': { accent: 'none', 'states focus-color light': 'text' },
  'material surfaces': { 'material surfaces': '()' }
}
const without = (key) => {
  const changes = { ...(WITHOUT[key] ?? { [key]: 'null' }) }
  // A token needs a value in both modes.
  if (/^(depth|material) (light|dark)|^palette (light|dark) (page|surface|overlay|sunken|divider|wash)$/.test(key)) {
    changes[key.replace(/ (light|dark) /, (_, mode) => ` ${mode === 'light' ? 'dark' : 'light'} `)] = 'null'
  }
  return Object.entries(changes).reduce((look, [path, value]) => `map.set(${look}, ${path.split(' ').join(', ')}, ${value})`, 'looks.$dense')
}

test('every key of a look has a visible effect', async () => {
  const body = `<h1 class="title">Title</h1><p>text <code>code</code> <a href="#x" id="focus">link</a></p>
    <div class="block">block</div><div class="block">block</div><hr>
    <div class="box">box</div><div class="card"><div class="card-content">card</div></div>
    <button class="button">Button</button><button class="button is-primary">Primary</button><button class="button is-primary is-outlined">Outlined</button>
    <button class="button is-info">i</button><button class="button is-success">s</button><button class="button is-warning">w</button><button class="button is-danger">d</button>
    <button class="button is-small">small</button><button class="button is-warning is-outlined">Outlined</button>
    <button class="button" id="pressed" style="position: fixed; z-index: 999; top: 0; left: 0; width: 200px; height: 60px" onmousedown="event.preventDefault()">Pressed</button>
    <div class="field"><label class="label">Label</label><input class="input"></div><div class="field">x</div><progress class="progress is-small" value="1" max="2"></progress><span class="tag">tag</span><span class="tag has-text-grey">gray</span><i style="color: var(--bulma-grey)">gray</i>
    <strong>strong</strong><aside class="menu"><p class="menu-label">Label</p><ul class="menu-list"><li><a href="#m">Item</a></li></ul></aside>
    <div class="dropdown"><div class="dropdown-content"><a class="dropdown-item" href="#d">Item</a></div></div>
    <table class="table"><thead><tr><th>Head</th></tr></thead><tbody><tr><td>Cell</td></tr></tbody></table>
    <div class="modal is-active" style="position: static"><div class="modal-background" style="position: static"></div><div class="modal-card"><header class="modal-card-head">h</header><div class="modal-card-body">b</div></div></div>
    <div class="notices" style="position: static"><div class="toast">toast</div><div class="snackbar">snackbar</div></div><nav class="navbar is-glass">nav</nav>
    <div class="fade-leave-active">leaving</div><div class="fade-enter-active">entering</div><div class="b-table">table</div>
    <i style="background: var(--buefy-surface-overlay)">overlay</i><i style="border-radius: var(--bulma-radius-medium)">medium</i><i style="background: var(--buefy-surface-sunken); border-color: var(--buefy-material-border)">sunken</i>`
  const { page: p, close } = await openPage(`<!doctype html><html lang="en"><head><style>${buefyCss}</style><style id="look"></style><style id="still">*, ::before { transition: none !important }</style></head><body>${body}</body></html>`)
  try {
    // A link with the keyboard focus and a pressed button. The button does not take the
    // focus away, and its fixed place keeps it under the mouse in every look.
    await p.evaluate(() => document.getElementById('focus').focus({ focusVisible: true }))
    await p.locator('#pressed').hover()
    await p.mouse.down()
    const dense = compileSass(`${USE} @include kit.theme(looks.$dense);`)
    const seen = (sheet) =>
      p.evaluate((text) => {
        document.getElementById('look').textContent = text
        const still = document.getElementById('still').sheet
        const result = []
        const read = (wanted) => {
          for (const el of document.querySelectorAll('html, body, body *')) {
            for (const pseudo of [null, '::before']) {
              const cs = getComputedStyle(el, pseudo)
              for (const prop of cs) if (wanted(prop)) result.push(cs.getPropertyValue(prop))
            }
          }
        }
        for (const mode of ['light', 'dark']) {
          document.documentElement.setAttribute('data-theme', mode)
          read((prop) => !prop.startsWith('--') && !prop.startsWith('transition'))
        }
        // Durations and curves, for which transitions have to be on.
        still.disabled = true
        read((prop) => prop.startsWith('transition'))
        still.disabled = false
        return result.join('|')
      }, sheet)
    await seen(dense)
    assert.ok(await p.evaluate(() => document.getElementById('pressed').matches(':active:hover')), 'the button must be pressed')
    const complete = await seen(dense)
    assert.ok((await seen(dense)) === complete, 'reading twice gives the same')
    const silent = []
    for (const key of KEYS) {
      if (ELSEWHERE[key]) continue
      if ((await seen(compileSass(`${USE} @include kit.theme(${without(key)});`))) === complete) silent.push(key)
    }
    assert.ok(KEYS.length > 80, `${KEYS.length} keys`)
    assert.deepEqual(silent, [])
  } finally {
    await close()
  }
})
