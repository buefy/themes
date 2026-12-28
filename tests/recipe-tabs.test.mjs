// Tabs of the kit (src/kit/recipes/_tabs.scss and _marker.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, shutdown } from './harness.mjs'
import { apart, computes, EACH, LOOKS, openColumn, readable, tab } from './columns.mjs'

before(launch)
after(shutdown)

const tabs = (id, box = '', nav = '') =>
  `<div class="b-tabs ${box}" id="${id}"><nav class="tabs ${nav}"><ul><li class="is-active"><a class="on" href="#1">One</a></li><li><a class="off" href="#2">Two</a></li></ul></nav><section class="tab-content"><div class="tab-item">x</div></section></div>`
const BODY = `<div class="card"><div class="card-content" style="width: 600px">
  ${tabs('plain')} ${tabs('vertical', 'is-vertical')} ${tabs('wide', '', 'is-fullwidth')} ${tabs('boxed', '', 'is-boxed')} ${tabs('toggle', '', 'is-toggle')}
</div></div>`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: tabs`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['plain', 'vertical', 'wide', 'boxed', 'toggle'].flatMap((id) => [`#${id} .on`, `#${id} .off`]))
      const [on, list] = [await seen('#plain .on'), await seen('#plain ul')]
      const filled = look === 'elevated' || look === 'glass'
      assert.equal(on.fill !== on.behind, filled, 'the active tab has a fill')
      await computes(page, [
        ['#plain .on', 'fontWeight', '600'],
        ['#plain .off', 'fontWeight', look === 'elevated' ? '600' : '400'],
        ['#plain ul', 'borderBottomWidth', look === 'compact' ? '1px' : '0px'],
        ['#plain .on', 'borderRadius', { elevated: '10px', glass: '999px' }[look] ?? '0px'],
        ['#plain .on', 'content', filled ? 'none' : '""', '::after'],
        ['#plain .off', 'content', 'none', '::after'],
        ['#plain .on', 'boxShadow', look === 'glass' ? /rgba/ : 'none']
      ])
      assert.equal(list.fill !== list.behind, look === 'glass', 'only segmented tabs have a track')
      if (!filled) {
        const height = look === 'fluent' ? '3px' : '2px'
        await computes(page, [
          ['#plain .on', 'height', height, '::after'],
          ['#vertical .on', 'width', height, '::after']
        ])
        apart((await seen('#plain .on', '::after')).fill, on.behind, 'marker')
        assert.ok(parseFloat(await css('#vertical .on', 'height', '::after')) > 10, 'on its side, the marker is upright')
      }
      // Segments are as wide as their text, unless the app asks for the full width.
      const width = (id) => page.evaluate((s) => document.querySelector(`#${s} ul`).getBoundingClientRect().width, id)
      if (look === 'glass') assert.ok((await width('plain')) < 300 && (await width('wide')) > 500)

      await page.hover('#plain .off')
      await readable(page, ['#plain .off'])
      await page.mouse.move(0, 0)
      for (const which of ['on', 'off']) {
        await tab(page, `#plain .${which}`)
        assert.equal(await css(`#plain .${which}`, 'outlineStyle'), 'solid')
        apart(await css(`#plain .${which}`, 'outlineColor'), (await seen(`#plain .${which}`)).fill, 'focus')
      }
    } finally {
      await close()
    }
  })
}

test('types that an app chooses stay what they are', async () => {
  for (const look of LOOKS) {
    const { page, close } = await openColumn(look, 'light', BODY)
    try {
      await computes(page, [
        ['#boxed .on', 'borderTopWidth', '1px'],
        ['#toggle .on', 'borderTopWidth', '1px'],
        ['#boxed .on', 'content', 'none', '::after'],
        ['#toggle .on', 'content', 'none', '::after']
      ])
    } finally {
      await close()
    }
  }
})
