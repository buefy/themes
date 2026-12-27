// The app screens (scripts/screens.mjs): Buefy really renders them, everything
// that should be open is open, and no theme adds an accessibility violation.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { launch, shutdown, openScreen } from './harness.mjs'
import { VIEWS } from '../scripts/screens.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

before(launch)
after(shutdown)

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8')

// What has to be visible in each view. Each entry is a class Buefy itself renders,
// so a component that fails to mount or an overlay that stays closed is noticed.
const VISIBLE = {
  overview: ['.navbar', '.menu', '.box', '.message', '.tabs', '.b-table tr.is-selected', '.b-table tr.is-checked', '.tag', '.dropdown-content', '.toast.is-success', '.pagination'],
  form: ['.input.is-danger', '.input.is-success', '.input:disabled', '.select', '.textarea', '.taginput', '.autocomplete', '.datepicker', '.b-numberinput', '.b-slider', '.rate', '.checkbox', '.radio', '.switch', '.upload', '.card', '.message', '.notification'],
  dialog: ['.dialog .modal-card', '.dialog .modal-background', '.snackbar']
}

for (const view of VIEWS) {
  for (const [name, viewport] of Object.entries({ desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } })) {
    test(`screens: ${view} mounts without errors and shows its components (${name})`, async () => {
      const { page, errors, close } = await openScreen({ view, viewport })
      try {
        assert.deepEqual(errors, [])
        // The side menu is hidden on a phone, as in most apps.
        const expected = VISIBLE[view].filter((s) => !(name === 'phone' && s === '.menu'))
        const hidden = []
        for (const selector of expected) if (!(await page.locator(`${selector} >> visible=true`).count())) hidden.push(selector)
        assert.deepEqual(hidden, [])
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        assert.equal(overflow, 0, 'the page must not scroll sideways')
      } finally {
        await close()
      }
    })
  }
}

// Only the rules a stylesheet can break: the markup comes from Buefy and is the same
// in every theme. Disabled items are left out: WCAG has no contrast rule for them, but
// Buefy does not mark them in a way axe can see. tests/a11y.test.mjs runs the complete set on the gallery.
async function audit(options) {
  const { page, close } = await openScreen(options)
  try {
    await page.addScriptTag({ content: axeSource })
    return await page.evaluate(async () => {
      const { violations } = await axe.run({ include: [['body']], exclude: [['.is-disabled']] }, {
        runOnly: ['color-contrast', 'target-size'],
        resultTypes: ['violations']
      })
      return violations.flatMap((v) => v.nodes.map((n) => ({ key: `${v.id} @ ${n.target.join(' ')}`, detail: (n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? v.help })))
    })
  } finally {
    await close()
  }
}

for (const view of VIEWS) {
  for (const os of ['light', 'dark']) {
    test(`axe: no theme adds a violation to the ${view} screen (${os})`, async () => {
      const plain = await audit({ view, os })
      for (const v of plain) console.log(`# plain Buefy, ${view}, ${os}: ${v.key}: ${v.detail}`)
      const known = new Set(plain.map((v) => v.key))
      const added = []
      for (const theme of themeNames) for (const v of await audit({ theme, view, os })) if (!known.has(v.key)) added.push(`${theme}: ${v.key}: ${v.detail}`)
      assert.deepEqual(added, [])
    })
  }
}
