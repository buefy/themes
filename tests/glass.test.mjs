// glass-specific behaviour: which surfaces are frosted, which are only translucent, WCAG AA
// contrast over worst-case backdrops, the floating bars, the wash, and fallbacks.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'
import { root } from './helpers.mjs'
import { launch, shutdown, open, style, parseRgb, contrast, compositeOver, fade, BACKDROPS, canEmulateReducedTransparency } from './harness.mjs'

before(launch)
after(shutdown)

const OS = ['light', 'dark']
const css = readFileSync(path.join(root, 'dist/glass.css'), 'utf8')

const FROSTED = ['.dropdown .dropdown-content', '.modal-card', '#toast-default', '#snackbar']
// Floating bars blur on a ::before layer, not on the element itself.
const BARS = ['#plain-nav', '#glass-nav', '.b-sidebar .sidebar-content']
const UNBLURRED = ['.box', '.card', '.b-tooltip .tooltip-content', '.b-table .table-wrapper.is-card-list tr', '#btn-primary', '#input']
const COLOURED_TOASTS = ['#toast-primary', '#toast-link', '#toast-info', '#toast-success', '#toast-warning', '#toast-danger']

// The sidebar floats only when it is a part of the page.
async function openGlass(options) {
  const opened = await open({ theme: 'glass', ...options })
  await opened.page.evaluate(() => document.querySelector('.b-sidebar .sidebar-content').classList.add('is-static'))
  return opened
}
const alpha = async (page, selector, pseudo) => parseRgb(await style(page, selector, 'backgroundColor', pseudo)).a

async function expectSolid(page) {
  for (const [selector, pseudo] of [...FROSTED.map((s) => [s]), ...BARS.map((s) => [s, '::before'])]) {
    assert.equal(await style(page, selector, 'backdropFilter', pseudo), 'none', selector)
    assert.equal(await alpha(page, selector, pseudo), 1, `${selector} must be opaque`)
  }
}

for (const os of OS) {
  test(`frosted: dropdowns, dialogs, plain notices and the floating bars blur (${os} OS)`, async () => {
    const { page, close } = await openGlass({ os })
    try {
      // The layer of a dialog only blurs: what it changed would show in a color of the app.
      assert.equal(await style(page, '.modal-card', 'backdropFilter', '::before'), 'blur(24px)')
      assert.ok((await alpha(page, '.modal-card')) < 1, 'the dialog is translucent')
      for (const [selector, pseudo] of [...FROSTED.filter((s) => s !== '.modal-card').map((s) => [s]), ...BARS.map((s) => [s, '::before'])]) {
        const filter = await style(page, selector, 'backdropFilter', pseudo)
        assert.match(filter, /blur\(24px\)/, `${selector}: ${filter}`)
        assert.match(filter, /saturate\(1\.6\)/, selector)
        assert.ok((await alpha(page, selector, pseudo)) < 1, `${selector} tint should be translucent`)
      }
    } finally {
      await close()
    }
  })

  test(`page content is translucent at most, and never blurs (${os} OS)`, async () => {
    const { page, close } = await openGlass({ os })
    try {
      for (const selector of UNBLURRED) assert.equal(await style(page, selector, 'backdropFilter'), 'none', `${selector} must not be frosted`)
      for (const selector of ['.box', '.card', '#input']) assert.ok((await alpha(page, selector)) < 1, `${selector} lets the wash through`)
      assert.match(await style(page, 'html', 'backgroundImage', '::before'), /radial-gradient/, 'the page has a wash')
      // Safari on iOS cannot fix a background. The layer is below everything in the page.
      assert.equal(await style(page, 'html', 'backgroundImage'), 'none')
      assert.equal(await style(page, 'html', 'position', '::before'), 'fixed')
      assert.equal(await style(page, 'html', 'height', '::before'), await page.evaluate(() => `${innerHeight}px`))
      const top = await page.evaluate(() => {
        const low = document.createElement('div')
        low.style.cssText = 'position: fixed; inset: 0 auto auto 0; width: 9px; height: 9px; z-index: -1'
        document.body.replaceChildren(low)
        return document.elementFromPoint(4, 4) === low
      })
      assert.ok(top, 'also what an app puts at z-index -1')
    } finally {
      await close()
    }
  })

  test(`modal card: head, body and foot are transparent over the frosted card (${os} OS)`, async () => {
    const { page, close } = await openGlass({ os })
    try {
      for (const selector of ['.modal-card-head', '.modal-card-body', '.modal-card-foot']) assert.equal(await alpha(page, selector), 0, selector)
      assert.equal(await style(page, '.modal-card', 'borderRadius'), '28px')
    } finally {
      await close()
    }
  })

  // Worst case for any translucent surface: the page behind it is pure black or
  // pure white. Text must stay AA (4.5:1) on both.
  test(`contrast: text on every frosted surface meets AA over black and white backdrops (${os} OS)`, async () => {
    const { page, close } = await openGlass({ os })
    try {
      await page.evaluate(() => {
        document.querySelector('#modal-body').insertAdjacentHTML('beforeend', '<a id="modal-link" href="#m">Link</a><i id="modal-weak" style="color: var(--bulma-text-weak)">Weak</i>')
      })
      const cases = [
        ['dropdown item', '#dd-item', '.dropdown .dropdown-content'],
        ['modal body', '#modal-body', '.modal-card'],
        ['link', '#modal-link', '.modal-card'],
        ['muted text', '#modal-weak', '.modal-card'],
        ['snackbar', '#snackbar .text', '#snackbar'],
        ['snackbar action button', '#snackbar-action', '#snackbar'],
        ['neutral toast', '#toast-default', '#toast-default'],
        ['glass navbar item', '#glass-nav-item', '#glass-nav', '::before']
      ]
      const failures = []
      for (const [label, textSelector, surfaceSelector, pseudo] of cases) {
        const text = await style(page, textSelector, 'color')
        const surface = await style(page, surfaceSelector, 'backgroundColor', pseudo)
        // `opacity` on the surface element fades its text and background together
        // over the backdrop (Buefy gives toasts and snackbars opacity 0.92).
        const opacity = parseFloat(await style(page, surfaceSelector, 'opacity'))
        for (const [name, backdrop] of Object.entries(BACKDROPS)) {
          const seenText = compositeOver(fade(text, opacity), backdrop)
          const seenSurface = compositeOver(fade(surface, opacity), backdrop)
          const ratio = contrast(seenText, seenSurface)
          if (ratio < 4.5) failures.push(`${label} over ${name}: ${ratio.toFixed(2)}:1 (${text} on ${surface}, element opacity ${opacity})`)
        }
      }
      assert.deepEqual(failures, [])
    } finally {
      await close()
    }
  })
}

test('coloured toasts are solid: their color has a meaning', async () => {
  for (const os of OS) {
    const { page, close } = await openGlass({ os })
    try {
      for (const id of COLOURED_TOASTS) {
        assert.equal(await style(page, id, 'backdropFilter'), 'none', `${id} must not be frosted`)
        assert.equal(await alpha(page, id), 1, id)
        const ratio = contrast(await style(page, id, 'color'), await style(page, id, 'backgroundColor'))
        assert.ok(ratio >= 4.5, `${id}, ${os}: ${ratio.toFixed(2)}`)
      }
    } finally {
      await close()
    }
  }
})

test('navbar: always glass, with or without is-glass, and the blur layer does not trap fixed children', async () => {
  const { page, close } = await openGlass({})
  try {
    for (const prop of ['backgroundColor', 'backdropFilter', 'boxShadow', 'borderRadius']) {
      assert.equal(await style(page, '#glass-nav', prop, '::before'), await style(page, '#plain-nav', prop, '::before'), `is-glass changes nothing: ${prop}`)
    }
    assert.equal(await alpha(page, '#glass-nav'), 0)

    // backdrop-filter on the navbar itself would make it the containing block for
    // fixed descendants (the mobile dropdown). The layer lives on ::before, so a
    // fixed child inside a navbar far down the page still anchors to the viewport.
    for (const prop of ['backdropFilter', 'filter', 'transform']) assert.equal(await style(page, '#glass-nav', prop), 'none', prop)
    const top = (id) => page.evaluate((i) => document.getElementById(i).getBoundingClientRect().top, id)
    assert.equal(await top('fixed-child'), 0, 'fixed child must stay anchored to the viewport')
    assert.ok((await top('glass-nav')) > 0, 'sanity: the navbar itself is not at the top of the page')
  } finally {
    await close()
  }
})

test('controls are capsules, panels are round', async () => {
  const { page, close } = await openGlass({})
  try {
    assert.equal(await style(page, '.box', 'borderRadius'), '24px')
    assert.equal(await style(page, '.card', 'borderRadius'), '24px')
    for (const selector of ['#input', '#btn-primary']) assert.ok(parseFloat(await style(page, selector, 'borderRadius')) > 100, selector)
  } finally {
    await close()
  }
})

test('forced-colors mode removes every blur layer and the wash', async () => {
  const { page, close } = await openGlass({ forcedColors: 'active' })
  try {
    await expectSolid(page)
    // Some versions of Chromium list `none` once for each layer that the wash had.
    const images = (await style(page, 'html', 'backgroundImage', '::before')).split(', ')
    assert.deepEqual([...new Set(images)], ['none'])
  } finally {
    await close()
  }
})

test('prefers-reduced-transparency removes every blur layer and restores solid surfaces', { skip: !canEmulateReducedTransparency && 'cannot emulate prefers-reduced-transparency in this browser' }, async () => {
  for (const os of OS) {
    const { page, close } = await openGlass({ os, reducedTransparency: true })
    try {
      assert.ok(await page.evaluate(() => matchMedia('(prefers-reduced-transparency: reduce)').matches), 'emulation must be active for this test to mean anything')
      await expectSolid(page)
      for (const selector of ['.box', '.card']) assert.equal(await alpha(page, selector), 1, selector)
    } finally {
      await close()
    }
  }
})

test('without @supports (no backdrop-filter/color-mix) every frosted surface is solid', async () => {
  // Simulate an old browser by deleting every @supports block from the theme.
  const tree = postcss.parse(css)
  tree.walkAtRules('supports', (rule) => rule.remove())
  for (const os of OS) {
    const { page, close } = await openGlass({ os, css: tree.toString() })
    try {
      await expectSolid(page)
    } finally {
      await close()
    }
  }
})

test('blur has the Safari prefix, and the look bundles nothing', () => {
  let blurs = 0
  postcss.parse(css).walkRules((rule) => {
    const values = {}
    rule.walkDecls(/backdrop-filter$/, (d) => (values[d.prop] = d.value))
    if (!values['backdrop-filter']) return
    blurs++
    assert.equal(values['-webkit-backdrop-filter'], values['backdrop-filter'], rule.selector)
  })
  assert.ok(blurs > 5)
  assert.doesNotMatch(css, /@font-face|url\(/, 'glass must not bundle fonts or assets')
})
