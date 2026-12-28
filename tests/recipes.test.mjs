// What holds for all recipes of the kit together. Each group of controls has a test of its
// own (recipe-*.test.mjs).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { compileSass, evaluateSass } from './helpers.mjs'
import { buefyCss, diffSnapshots, launch, openPage, shutdown, snapshot } from './harness.mjs'
import { columnCss, LOOKS, MODES } from './columns.mjs'

before(launch)
after(shutdown)

const COLORS = ['', 'is-primary', 'is-info', 'is-success', 'is-danger', 'is-warning']
const each = (fn) => COLORS.map(fn).join('')
const check = (type, on, kind = '') =>
  `<label class="${type === 'switch' ? 'switch is-rounded' : `b-${type} ${type}`}"><input type="${type === 'radio' ? 'radio' : 'checkbox'}" ${on ? 'checked' : ''}><span class="check ${kind}">${type === 'checkbox' && on ? '<svg viewBox="0 0 1 1"></svg>' : ''}</span></label>`
const dialog = '<div class="dialog modal is-active" style="position: static"><div class="modal-background" style="position: static">x</div><div class="modal-card"><header class="modal-card-head"><p class="modal-card-title">Title</p></header><section class="modal-card-body">b</section><footer class="modal-card-foot">f</footer></div></div>'
const BODY = `<nav class="navbar"><a class="navbar-item is-active" href="#1">One</a><a class="navbar-item is-hovered" href="#2">Two</a></nav>
  <div class="b-sidebar"><div class="sidebar-content navbar is-static"><aside class="menu"><p class="menu-label">Label</p><ul class="menu-list"><li><a class="is-active" href="#1">One</a></li><li><a class="is-hovered" href="#2">Two</a></li></ul></aside></div></div>
  <p class="heading">Heading</p><p>text <a href="#x">link</a> <strong>x</strong></p>
  ${each((c) => `<button class="button ${c}">B</button> <button class="button ${c} is-hovered">B</button> <button class="button ${c} is-active">B</button> <button class="button ${c} is-outlined">B</button> <button class="button ${c}" disabled>B</button> <span class="tag ${c}">t</span> <span class="tag ${c} is-light">t</span> <input class="input ${c}" value="x"> ${check('checkbox', true, c)} ${check('radio', true, c)} ${check('switch', true, c)}`)}
  <button class="button is-text">B</button> <button class="button is-ghost">B</button> ${check('checkbox')} ${check('radio')} ${check('switch')}
  <button class="button" id="pointer" style="position: fixed; z-index: 999; top: 0; left: 0; width: 200px; height: 60px" onmousedown="event.preventDefault()">Pointer</button>
  <button class="button is-small">B</button> <button class="button is-medium">B</button> <input class="input is-small" value="x"> <input class="input is-medium" value="x">
  <label class="label" for="field">Label</label><textarea class="textarea">x</textarea><input class="input" placeholder="x" id="field"><span class="select"><select><option>x</option></select></span>
  <nav class="pagination"><ul class="pagination-list"><li><a class="pagination-link is-current" href="#1">1</a></li><li><a class="pagination-link" href="#2">2</a></li></ul></nav>
  <div class="b-tabs"><nav class="tabs"><ul><li class="is-active"><a href="#1">One</a></li><li><a href="#2">Two</a></li></ul></nav></div>
  <div class="card"><header class="card-header"><p class="card-header-title">Title</p></header><div class="card-content">x</div></div><div class="box">x</div>
  <div class="b-table"><table class="table is-striped is-hoverable"><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td><a href="#x">a</a></td><td>b</td></tr><tr><td>a</td><td>b</td></tr><tr class="is-selected"><td>a</td><td><a href="#x">b</a> ${check('checkbox', true, 'is-primary')}</td></tr></tbody></table></div>
  ${each((c) => `<article class="message ${c}"><div class="message-body">x</div></article><div class="notification ${c} is-light">x</div>`)} ${dialog}
  <div class="dropdown is-active"><div class="dropdown-menu" style="position: static"><div class="dropdown-content"><a class="dropdown-item is-active" href="#1">One</a><a class="dropdown-item is-hovered" href="#2">Two</a></div></div></div>
  <div class="notices" style="position: static"><div class="toast">x</div><div class="toast is-danger">x</div><div class="snackbar"><div class="text">x</div><div class="action"><button class="button">Undo</button></div></div></div>
  <button class="button is-primary" id="keyboard">Focus</button> <i style="background: var(--buefy-surface-overlay)">x</i>`
const html = (sheets, attrs = '') =>
  `<!doctype html><html lang="en" ${attrs}><head>${[buefyCss, ...sheets].map((s) => `<style>${s}</style>`).join('')}<style id="look"></style><style>*, ::before, ::after { transition: none !important; animation: none !important }</style></head><body>${BODY}</body></html>`

const USE = '@use "sass:map"; @use "sass:string"; @use "src/kit"; @use "src/kit/schema"; @use "tests/fixtures/columns";'

test('all four looks in one file equal four files', async () => {
  const together = compileSass(`${USE} @include kit.themes(columns.$all);`)
  for (const look of LOOKS) {
    for (const mode of MODES) {
      const snaps = []
      for (const [sheet, attrs] of [[columnCss(look), ''], [together, `data-buefy-theme="${look}"`]]) {
        const { page, close } = await openPage(html([sheet], `data-theme="${mode}" ${attrs}`))
        snaps.push(await snapshot(page))
        await close()
      }
      assert.deepEqual(diffSnapshots(...snaps), [], `${look}, ${mode}`)
    }
  }
})

// --- every key does something -----------------------------------------------------

const inspect = (map) =>
  evaluateSass(`meta.inspect(keys(${map}))`, `${USE} @function _kind($path, $v) { @if string.slice($path, 1, 9) == "controls " or $path == "states hover" or $path == "states disabled" { @return "=#{$v}"; } @return ""; } @function keys($map, $path: "") { $all: ""; @each $k, $v in $map { @if meta.type-of($v) == map { $all: $all + keys($v, "#{$path}#{$k} "); } @else if $v { $all: $all + "#{$path}#{$k}" + _kind("#{$path}#{$k}", $v) + ";"; } } @return $all; }`)
    .replace(/^\W+|\W+$/g, '')
    .split(/\W*;\W*/)
    .map((entry) => {
      const [key, kind] = entry.split('=')
      // Kinds count one by one, other keys once.
      return { key, name: kind ? `${key} ${kind}` : key }
    })

const ELSEWHERE = {
  'density coarse-control-height': 'needs a touch screen',
  'density bar-gap': 'the same as its fallback',
  'type chosen-weight': 'the same as its fallback',
  'states disabled-opacity': 'the same as its fallback'
}
// What taking a key out means where null does not work.
const NAMED = { 'palette grays': 'bulma', 'borders button-edge': 'soft' }
const PAIRED = /^(depth|material) (light|dark) |^palette (light|dark) (page|surface|overlay|sunken|divider|wash|border-strong|field|control|edge|hover|chosen|chosen-text|chosen-shadow|tonal|bar|inverse|inverse-text|inverse-accent)$/
function without(look, key) {
  const changes = { [key]: key.startsWith('controls ') || /^states (hover|disabled)$/.test(key) ? 'bulma' : NAMED[key] ?? 'null' }
  if (PAIRED.test(key)) changes[key.replace(/ (light|dark) /, (_, mode) => ` ${mode === 'light' ? 'dark' : 'light'} `)] = 'null'
  if (key === 'palette neutral') changes['palette grays'] = 'bulma'
  if (key === 'accent light') Object.assign(changes, { 'accent light': undefined, accent: 'none', 'states focus-color light': 'text', 'states focus-color dark': 'text' })
  // A switch needs its three sizes, and a glass button its fill.
  if (/^density switch-/.test(key)) changes[key] = '1.2em'
  if (/^palette (light|dark) control$/.test(key)) for (const mode of MODES) changes[`palette ${mode} control`] = 'rgba(255, 0, 0, 0.3)'
  if (key === 'material surfaces') changes[key] = '()'
  return Object.entries(changes)
    .filter(([, value]) => value)
    .reduce((map, [path, value]) => `map.set(${map}, ${path.split(' ').join(', ')}, ${value})`, `columns.$${look}`)
}

// About 200 looks, each read completely. Firefox is very slow at that, and what a key
// does is not up to the browser.
const skip = process.env.BROWSER === 'firefox' && 'the same in every browser'
test('every key and every kind of the four looks has a visible effect', { skip }, async () => {
  const { page, close } = await openPage(html([]))
  try {
    await page.evaluate(() => document.getElementById('keyboard').focus({ focusVisible: true }))
    await page.locator('#pointer').hover()
    // Three states of the page: a focused button, a focused field, a pressed button.
    const VIEWS = ['keyboard', 'field', 'pressed'].flatMap((state) => MODES.map((mode) => [state, mode]))
    const seen = async (css, state, mode) => {
      if (state === 'pressed') await page.mouse.down()
      const result = await page.evaluate(
        ([text, id, mode]) => {
          document.getElementById('look').textContent = text
          document.documentElement.setAttribute('data-theme', mode)
          if (id !== 'pressed') document.getElementById(id).focus({ focusVisible: true })
          const result = []
          const elements = id === 'keyboard' ? document.querySelectorAll('html, body, body *') : document.querySelectorAll(`#pointer, #${id === 'pressed' ? 'pointer' : id}`)
          for (const el of elements) {
            for (const pseudo of [null, '::before', '::after', ...(el.placeholder ? ['::placeholder'] : [])]) {
              const cs = getComputedStyle(el, pseudo)
              if (/^::(before|after)$/.test(pseudo) && cs.content === 'none') continue
              for (const prop of cs) if (!prop.startsWith('--') && !prop.startsWith('transition')) result.push(cs.getPropertyValue(prop))
            }
          }
          return result.join('|')
        },
        [css, state, mode]
      )
      if (state === 'pressed') await page.mouse.up()
      return result
    }
    // Most keys show in the first view, so the others are only looked at when it is the same.
    const differs = async (css, complete) => {
      for (const [i, view] of VIEWS.entries()) if ((await seen(css, ...view)) !== complete[i]) return true
      return false
    }
    const silent = []
    const done = new Set()
    let count = 0
    for (const look of LOOKS) {
      const complete = []
      for (const view of VIEWS) complete.push(await seen(columnCss(look), ...view))
      for (const { key, name } of inspect(`columns.$${look}`)) {
        if (done.has(name) || ELSEWHERE[key] || /^(motion|type (family|code)|material (light|dark) border)/.test(key)) continue
        count++
        if (await differs(compileSass(`${USE} @include kit.theme(${without(look, key)});`), complete)) done.add(name)
        else silent.push(`${look}: ${name}`)
      }
    }
    assert.ok(count > 150, `${count} keys`)
    // A key may be silent in one look and not in another.
    assert.deepEqual(silent.filter((entry) => !done.has(entry.replace(/^\w+: /, ''))), [])
  } finally {
    await close()
  }
})

test('every kind is in one of the four looks', () => {
  const picked = LOOKS.flatMap((look) => inspect(`columns.$${look}`).map(({ name }) => name))
  const all = evaluateSass('meta.inspect(schema.$kinds)', USE).match(/"[^"]+": \([^)]*\)/g).flatMap((entry) => {
    const [, path, kinds] = entry.match(/"([^"]+)": \(([^)]*)\)/)
    return /^(controls|states)/.test(path) ? kinds.split(', ').filter((kind) => kind !== 'bulma').map((kind) => `${path.replace('.', ' ')} ${kind}`) : []
  })
  // tests/recipe-surface.test.mjs has this one.
  assert.deepEqual(all.filter((kind) => !picked.includes(kind)), ['controls dialog-head line'])
})
