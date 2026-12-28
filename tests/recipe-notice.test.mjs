// Dropdown, toast and snackbar of the kit (src/kit/recipes/_notice.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, shutdown } from './harness.mjs'
import { apart, computes, EACH, LOOKS, openColumn, readable, tab } from './columns.mjs'

before(launch)
after(shutdown)

const COLORS = ['primary', 'link', 'info', 'success', 'warning', 'danger']
const BODY = `<div class="dropdown is-active"><div class="dropdown-menu"><div class="dropdown-content">
    <a class="dropdown-item" id="off" href="#1">One</a><a class="dropdown-item is-active" id="on" href="#2">Two</a><button class="dropdown-item" id="button">Three</button><hr class="dropdown-divider"><div class="has-link"><a href="#4" id="link">Four</a></div><i id="hover" style="background: var(--buefy-hover)"></i>
    <div class="dropdown-item is-active" id="plain-on">Five</div>
  </div></div></div>
  <div class="notices" style="position: static; margin-top: 300px"><div class="toast" id="toast">Saved</div>${COLORS.map((c) => `<div class="toast is-${c}" id="toast-${c}">Saved</div>`).join('')}
    ${['', ...COLORS].map((c) => `<div class="snackbar is-${c}" id="snackbar-${c || 'plain'}"><div class="text">Saved</div><div class="action is-${c}"><button class="button">Undo</button></div></div>`).join('')}</div>`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: dropdown`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['#off', '#on', '#button', '#link', '#plain-on'])
      const [on, off] = [await seen('#on'), await seen('#off')]
      assert.notEqual(on.fill, on.behind)
      assert.equal(off.fill, off.behind)
      // glass and compact fill it with the accent.
      if (look === 'glass' || look === 'compact') apart(on.fill, on.behind, 'active', 2.5)
      await computes(page, [
        ['#off', 'borderTopLeftRadius', { elevated: '10px', fluent: '4px', glass: '999px', compact: '0px' }[look]],
        ['#on', 'fontWeight', '600'],
        ['.dropdown-content', 'paddingLeft', { elevated: '6px', fluent: '4px', glass: '5.625px', compact: '0px' }[look]],
        ['.dropdown-content', 'backdropFilter', { fluent: 'blur(30px) saturate(1.25)', glass: 'blur(24px) saturate(1.6)' }[look] ?? 'none']
      ])
      for (const id of ['off', 'button', 'link']) {
        await page.hover(`#${id}`)
        assert.equal((await seen(`#${id}`)).fill, (await seen('#hover')).fill, `${id} under the pointer`)
        assert.notEqual((await seen(`#${id}`)).fill, off.fill)
        await readable(page, [`#${id}`])
      }
      await page.hover('#on')
      await readable(page, ['#on'])
      await tab(page, '#off')
      apart(await css('#off', 'outlineColor'), off.fill, 'focus')
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: toast and snackbar`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['toast', ...COLORS.map((c) => `toast-${c}`)].map((id) => `#${id}`))
      await readable(page, ['plain', ...COLORS].flatMap((c) => [`#snackbar-${c}`, `#snackbar-${c} .button`]))
      await page.hover('#snackbar-danger .button')
      await readable(page, ['#snackbar-danger .button'])
      assert.match(await css('#snackbar-danger .button', 'textDecoration'), /underline/)
      // The opposite of the page.
      apart((await seen('#toast')).fill, (await seen('#toast')).behind, 'plain toast', 7)
      assert.notEqual((await seen('#toast-danger')).fill, (await seen('#toast')).fill)
      await computes(page, [
        ['#toast', 'borderTopLeftRadius', { elevated: '999px', fluent: '4px', glass: '999px', compact: '2px' }[look]],
        ['#snackbar-plain', 'borderTopLeftRadius', { elevated: '14px', fluent: '4px', glass: '20px', compact: '2px' }[look]],
        ['#toast', 'opacity', '1'],
        ['#toast', 'boxShadow', /rgb/]
      ])
      assert.match(await css('#toast-danger', 'backgroundColor'), /^rgb\(/, 'a color with a meaning is never translucent')
      await tab(page, '#snackbar-plain .button')
      assert.equal(await css('#snackbar-plain .button', 'outlineStyle'), 'solid')
      apart(await css('#snackbar-plain .button', 'outlineColor'), (await seen('#snackbar-plain')).fill, 'focus on the snackbar')
    } finally {
      await close()
    }
  })
}

test("an app's own colors win", async () => {
  const app = '.notices { --bulma-snackbar-background-color: rgb(1, 2, 3) } .dropdown { --bulma-dropdown-item-background-l: 50% }'
  for (const look of LOOKS) {
    const { page, close } = await openColumn(look, 'light', BODY, { app })
    try {
      await computes(page, [
        ['#snackbar-plain', 'backgroundColor', look === 'glass' ? /^(rgba|color)\(/ : 'rgb(1, 2, 3)'],
        ['#off', 'backgroundColor', /^rgb\(/]
      ])
    } finally {
      await close()
    }
  }
})
