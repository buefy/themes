// Surfaces are made of parts (a dialog of head, body and foot; a menu of items).
// These tests check that the parts of one surface look like one piece in every
// theme: no opaque blocks on a frosted or gray surface, no bands, no odd corners.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, shutdown, open, openGallery, openScreen, style, parseRgb } from './harness.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

before(launch)
after(shutdown)

const alpha = async (page, selector) => parseRgb(await style(page, selector, 'backgroundColor')).a

for (const theme of themeNames) {
  for (const os of ['light', 'dark']) {
    test(`${theme}: items at rest let their surface show, active and hovered ones are filled (${os})`, async () => {
      const { page, close } = await openScreen({ theme, os })
      try {
        const REST = ['.dropdown-content a.dropdown-item:nth-child(1)', '.dropdown-content a.is-disabled', '.menu-list > li:first-child > a', '.menu-list ul a']
        for (const selector of REST) assert.equal(await alpha(page, selector), 0, `${selector} paints a block on its surface`)
        for (const selector of ['.dropdown-content a.is-active', '.menu-list a.is-active']) assert.equal(await alpha(page, selector), 1, `${selector} must stay filled`)
        for (const selector of [REST[0], REST[2]]) {
          await page.locator(selector).first().hover()
          assert.equal(await alpha(page, selector), 1, `${selector} must react to hover`)
        }
      } finally {
        await close()
      }
    })
  }

  test(`${theme}: the head of a dialog casts no shadow on its body`, async () => {
    const { page, close } = await openScreen({ theme, view: 'dialog' })
    try {
      assert.equal(await style(page, '.dialog .modal-card-head', 'boxShadow'), 'none')
    } finally {
      await close()
    }
  })

  test(`${theme}: the shadow of a modal card follows its round corners`, async () => {
    const { page, close } = await open({ theme })
    try {
      const card = parseFloat(await style(page, '.modal-card', 'borderTopLeftRadius'))
      assert.equal(card, parseFloat(await style(page, '.modal-card-head', 'borderTopLeftRadius')))
      assert.ok(card > 0)
    } finally {
      await close()
    }
  })
}

for (const theme of themeNames) {
  test(`${theme}: a full screen dialog has square corners`, async () => {
    const { page, close } = await open({ theme })
    try {
      await page.evaluate(() => {
        document.body.innerHTML = '<div class="modal is-active is-full-screen"><div class="modal-background"></div><div class="animation-content"><div class="modal-card"><header class="modal-card-head">h</header><section class="modal-card-body">b</section></div></div></div>'
      })
      assert.equal(await style(page, '.modal-card', 'borderRadius'), '0px')
    } finally {
      await close()
    }
  })
}

for (const [name, openPage] of Object.entries({ gallery: () => openGallery({ theme: 'fluent' }), 'app screen': () => openScreen({ theme: 'fluent', view: 'dialog' }) })) {
  test(`${name}: head, body and foot of a dialog touch each other`, async () => {
    const { page, close } = await openPage()
    try {
      const gaps = await page.evaluate(() => {
        const [head, body, foot] = ['head', 'body', 'foot'].map((part) => document.querySelector(`.modal-card-${part}`).getBoundingClientRect())
        return [body.top - head.bottom, foot.top - body.bottom].map(Math.round)
      })
      assert.deepEqual(gaps, [0, 0])
    } finally {
      await close()
    }
  })
}
