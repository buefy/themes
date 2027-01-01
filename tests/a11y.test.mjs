// axe-core audit of the component gallery (WCAG 2.0/2.1/2.2 A and AA rules).
//
// Plain Buefy is audited first. A theme must introduce NO violation that plain
// Buefy does not already have, in light and dark, and may not lower a contrast that
// is too low in plain Buefy, so we only ever fail on what a theme changed. Baseline issues are printed so they stay visible.
//
// The colourful #backdrop-demo section is audited with every rule except
// colour-contrast: axe cannot see through a backdrop-filter, so contrast over
// translucent surfaces is checked numerically against worst-case backdrops in
// fluent.test.mjs and glass.test.mjs instead.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { launch, shutdown, openGallery } from './harness.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

before(launch)
after(shutdown)

const require = createRequire(import.meta.url)
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')

const THEMES = [
  ...themeNames.map((name) => ({ label: name, options: { theme: name } })),
  ...themeNames.map((name) => ({ label: `all (${name})`, options: { theme: 'all', htmlAttrs: `data-buefy-theme="${name}"` } }))
]
const SCHEMES = ['light', 'dark']

async function audit(options) {
  const { page, close } = await openGallery(options)
  try {
    await page.addScriptTag({ content: axeSource })
    const violations = await page.evaluate(async () => {
      const tags = { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }
      const flatten = (results) =>
        results.violations.flatMap((v) =>
          v.nodes.map((n) => ({
            rule: v.id,
            target: n.target.join(' '),
            detail: (n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? v.help,
            contrast: n.any[0]?.data?.contrastRatio
          }))
        )

      // 1. Everything except the frosted section, with every rule (contrast included).
      const main = await axe.run(
        { include: [['body']], exclude: [['#backdrop-demo']] },
        { runOnly: tags, resultTypes: ['violations'] }
      )
      // 2. The frosted section with every rule EXCEPT colour contrast: axe cannot
      //    see through backdrop-filter, so contrast over translucent surfaces is
      //    measured numerically in fluent.test.mjs and glass.test.mjs instead.
      //    Its links, landmarks and names are still audited here.
      const frosted = await axe.run(
        { include: [['#backdrop-demo']] },
        { runOnly: tags, rules: { 'color-contrast': { enabled: false } }, resultTypes: ['violations'] }
      )
      return [...flatten(main), ...flatten(frosted)]
    })
    return violations
  } finally {
    await close()
  }
}

const key = (v) => `${v.rule} @ ${v.target}`

// What is new, and what plain Buefy has too but with more contrast.
function worse(baseline, violations) {
  const before = new Map(baseline.map((v) => [key(v), v]))
  return violations.filter((v) => !before.has(key(v)) || v.contrast < before.get(key(v)).contrast - 0.05)
}

for (const os of SCHEMES) {
  test(`axe: themes add no accessibility violations beyond plain Buefy (${os})`, async () => {
    const baseline = await audit({ os })
    if (baseline.length) {
      console.log(`# plain Buefy (${os}) already has ${baseline.length} violation(s):`)
      for (const v of baseline) console.log(`#   ${key(v)}: ${v.detail}`)
    }

    const introduced = []
    for (const { label, options } of THEMES) {
      for (const v of worse(baseline, await audit({ ...options, os }))) introduced.push(`${label}: ${key(v)}: ${v.detail}`)
    }
    assert.deepEqual(introduced, [], 'a theme introduced violations that plain Buefy does not have')
  })
}

test('a contrast that is lower than in plain Buefy counts, one that is as low does not', () => {
  const low = (contrast) => ({ rule: 'color-contrast', target: '.panel-heading', contrast })
  assert.deepEqual(worse([low(2.1)], [low(1.4)]), [low(1.4)])
  assert.deepEqual(worse([low(2.1)], [low(2.1)]), [])
  assert.deepEqual(worse([low(2.1)], [low(3.2)]), [])
  assert.deepEqual(worse([], [low(3.2)]), [low(3.2)])
})

test('axe: the audit actually detects problems (guard against a vacuous pass)', async () => {
  const { page, close } = await openGallery({})
  try {
    await page.addScriptTag({ content: axeSource })
    // Inject a known violation: light grey text on white.
    await page.evaluate(() => {
      const p = document.createElement('p')
      p.id = 'bad'
      p.style.cssText = 'color:#ccc;background:#fff'
      p.textContent = 'Low contrast text that axe must flag'
      document.querySelector('main .container').append(p)
    })
    const rules = await page.evaluate(async () => {
      const results = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2aa'] }, resultTypes: ['violations'] })
      return results.violations.map((v) => v.id)
    })
    assert.ok(rules.includes('color-contrast'), `expected color-contrast, got ${rules.join(', ') || 'nothing'}`)
  } finally {
    await close()
  }
})
