// Behaviour every theme must share: surfaces use elevation tokens, motion and
// focus follow tokens, in light and dark.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { SURFACES, launch, shutdown, open, shadow, style, rootVar } from './harness.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

// Themes whose page and cards are different layers. In the others both have Bulma's color.
const LAYERED = { elevated: ['light', 'dark'], fluent: ['light', 'dark'], glass: ['light', 'dark'], compact: ['dark'] }
// What a recipe draws without the shadow, or on a dark navbar. tests/recipe-*.test.mjs check it.
const BY_RECIPE = {
  elevated: ['.modal-card-head', '.switch .check'],
  fluent: ['.modal-card-head', '.switch .check'],
  glass: ['.modal-card-head', '.switch .check'],
  compact: ['.modal-card-head', '.switch .check', '.navbar .navbar-dropdown.is-boxed']
}
// Width and distance of the focus ring.
const RING = { elevated: ['3px', '2px'], fluent: ['2px', '1px'], glass: ['2px', '2px'], compact: ['2px', '1px'] }

before(launch)
after(shutdown)

test('sanity baseline: without a theme Buefy has no modal-card shadow', async () => {
  const bare = await open({})
  try {
    assert.equal(await shadow(bare.page, '.modal-card'), 'none')
  } finally {
    await bare.close()
  }
})

for (const name of themeNames) {
  for (const os of ['light', 'dark']) {
    test(`${name}: surfaces use their elevation token (${os} OS)`, async () => {
      const { page, close } = await open({ theme: name, os })
      try {
        const failures = []
        for (const [selector, pseudo, level] of SURFACES) {
          if (BY_RECIPE[name]?.includes(selector)) continue
          const expected = await shadow(page, `#probe-${level}`)
          const actual = await shadow(page, selector, pseudo)
          if (actual !== expected) failures.push(`${selector}${pseudo}: expected elevation-${level} (${expected}), got ${actual}`)
        }
        assert.deepEqual(failures, [])
      } finally {
        await close()
      }
    })

    test(`${name}: page and card layering (${os} OS)`, async () => {
      const bare = await open({ os })
      const themed = await open({ theme: name, os })
      try {
        const pageBg = (p) => style(p.page, 'html', 'backgroundColor')
        const cardBg = (p) => style(p.page, '.box', 'backgroundColor')
        if (LAYERED[name]?.includes(os)) {
          assert.notEqual(await pageBg(themed), await cardBg(themed), 'page and card should be different layers')
        } else {
          // Bulma's own colours exactly
          assert.equal(await pageBg(themed), await pageBg(bare))
          assert.equal(await cardBg(themed), await cardBg(bare))
        }
      } finally {
        await bare.close()
        await themed.close()
      }
    })
  }

  test(`${name}: elevation tokens differ between light and dark`, async () => {
    const light = await open({ theme: name, os: 'light' })
    const dark = await open({ theme: name, os: 'dark' })
    try {
      for (const level of [1, 2, 3, 4]) {
        assert.notEqual(await shadow(light.page, `#probe-${level}`), await shadow(dark.page, `#probe-${level}`))
      }
    } finally {
      await light.close()
      await dark.close()
    }
  })

  test(`${name}: motion follows tokens, leaving accelerates, reduced motion collapses`, async () => {
    const normal = await open({ theme: name })
    const reduced = await open({ theme: name, reducedMotion: 'reduce' })
    try {
      assert.equal(await rootVar(normal.page, '--bulma-speed-slow'), await rootVar(normal.page, '--buefy-motion-duration-normal'))
      // entering uses the standard curve, leaving uses the accelerate curve
      assert.equal(
        await style(normal.page, '#enter', 'transitionTimingFunction'),
        await style(normal.page, '#probe-std', 'transitionTimingFunction')
      )
      assert.equal(
        await style(normal.page, '#leave', 'transitionTimingFunction'),
        await style(normal.page, '#probe-accel', 'transitionTimingFunction')
      )
      for (const v of ['--bulma-speed', '--bulma-speed-slow', '--bulma-speed-slower', '--bulma-duration']) {
        // The CSS minifier may print 0.01ms as .01ms, so compare numerically.
        const value = await rootVar(reduced.page, v)
        assert.ok(value.endsWith('ms') && parseFloat(value) === 0.01, `${v} was ${value}`)
      }
    } finally {
      await normal.close()
      await reduced.close()
    }
  })

  for (const os of ['light', 'dark']) {
    test(`${name}: keyboard focus ring uses the focus token (${os} OS)`, async () => {
      const { page, close } = await open({ theme: name, os })
      try {
        const expected = await style(page, '#probe-color', 'color')
        const ringOf = (selector) =>
          page.evaluate((sel) => {
            const s = getComputedStyle(document.querySelector(sel))
            return { color: s.outlineColor, width: s.outlineWidth, offset: s.outlineOffset, style: s.outlineStyle }
          }, selector)
        const expectRing = (ring) => {
          assert.equal(ring.color, expected)
          assert.equal(ring.width, RING[name][0])
          assert.equal(ring.offset, RING[name][1])
          assert.equal(ring.style, 'solid')
        }

        // Tab until the target has focus, so the test does not depend on how
        // many other focusable elements the page happens to contain.
        const tabUntil = async (reached) => {
          for (let i = 0; i < 30; i++) {
            await page.keyboard.press('Tab')
            if (await page.evaluate(reached)) return
          }
          throw new Error('keyboard focus never reached the target')
        }

        await tabUntil(() => document.activeElement?.type === 'checkbox')
        expectRing(await ringOf('.switch .check'))

        await tabUntil(() => document.activeElement?.id === 'link')
        expectRing(await ringOf('#link'))
      } finally {
        await close()
      }
    })
  }
}
