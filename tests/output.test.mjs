// Static invariants of the shipped files: scoping of all.css, token integrity,
// and the manifest. No browser needed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'
import { compileSass, evaluateSass, root, specificity, splitSelectors, stripWhere } from './helpers.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

const read = (file) => readFileSync(path.join(root, file), 'utf8')
const pkg = JSON.parse(read('package.json'))
const manifest = JSON.parse(read('dist/manifest.json'))
const OUTPUTS = [...themeNames, 'all']

// The recipes of the kit, with the four looks they were made for.
const column = (code) => compileSass(`@use "src/kit"; @use "tests/fixtures/columns"; ${code}`)
const COLUMNS = ['elevated', 'fluent', 'glass', 'compact']
const SHEETS = {
  ...Object.fromEntries(OUTPUTS.map((name) => [name, read(`dist/${name}.css`)])),
  ...Object.fromEntries(COLUMNS.map((name) => [`the recipes of ${name}`, column(`@include kit.theme(columns.$${name});`)])),
  'all recipes': column('@include kit.themes(columns.$all);')
}

const declared = (css) => {
  const props = new Set()
  postcss.parse(css).walkDecls(/^--_?buefy-/, (d) => props.add(d.prop))
  return props
}
// Tokens that a rule reads without a fallback.
const referenced = (css) => {
  const props = new Set()
  postcss.parse(css).walkDecls((d) => {
    for (const m of d.value.matchAll(/var\((--_?buefy-[\w-]+)\s*\)/g)) props.add(m[1])
  })
  return props
}

const known = new Set(evaluateSass('map.keys(schema.$tokens)', '@use "sass:map"; @use "src/kit/schema";').match(/[\w-]+/g).map((name) => `--buefy-${name}`))

for (const [name, css] of Object.entries(SHEETS)) {
  test(`${name}: every --buefy token a rule reads is declared by the same file`, () => {
    const missing = [...referenced(css)].filter((p) => !declared(css).has(p))
    assert.deepEqual(missing, [], 'a rule reads a token this theme never sets (it would silently break)')
  })

  test(`${name}: only schema tokens are ever declared`, () => {
    const allowed = OUTPUTS.includes(name) ? new Set(manifest.tokens.map((t) => t.property)) : known
    const unknown = [...declared(css)].filter((p) => !p.startsWith('--_') && !allowed.has(p))
    assert.deepEqual(unknown, [])
  })
}

test('a look may leave out what its rules have a fallback for', () => {
  const css = compileSass('@use "src/kit"; @include kit.theme((states: (focus-width: 3px, focus-color: (light: red, dark: blue))));')
  assert.match(css, /var\(--buefy-focus-ring-offset, 1px\)/)
  assert.deepEqual([...referenced(css)].filter((p) => !declared(css).has(p)), [])
})

const HOST = /:root(?::is\(((?:\[data-buefy-theme="?\w+"?\],? ?)+)\)|(\[data-buefy-theme="?\w+"?\]))/g

for (const [name, themes] of [['all', themeNames], ['all recipes', COLUMNS]]) test(`${name}: nothing is global, every rule is scoped to a theme on <html>`, () => {
  const unscoped = []
  const seen = new Set()
  postcss.parse(SHEETS[name]).walkRules((rule) => {
    for (const selector of splitSelectors(rule.selector)) {
      const hosts = [...selector.matchAll(HOST)]
      if (!hosts.length) unscoped.push(selector)
      for (const host of hosts) for (const [, name] of host[0].matchAll(/data-buefy-theme="?(\w+)/g)) seen.add(name)
    }
  })
  assert.deepEqual(unscoped, [], 'unscoped selectors would change the page even with no theme selected')
  assert.deepEqual([...seen].sort(), [...themes].sort())
})

test('the rules of the components are in all.css once, not once per theme', () => {
  const rules = (name) => {
    let count = 0
    postcss.parse(read(`dist/${name}.css`)).walkRules((rule) => {
      if (/--buefy-surface-raised\)/.test(rule.toString()) && /\.box/.test(rule.selector)) count++
    })
    return count
  }
  assert.equal(rules('elevated'), 1)
  assert.equal(rules('all'), 1)
})

// An app overrides a theme with ordinary selectors only while the theme adds no weight.
for (const [name, css] of Object.entries(SHEETS)) {
  test(`${name}: no selector is heavier than Bulma's own, and nothing is !important`, () => {
    const problems = []
    postcss.parse(css).walkDecls((d) => {
      // In contrast modes nothing may put an unreadable color back, see src/kit/_forced.scss.
      const forced = d.parent.parent.params?.includes('forced-colors')
      // Bulma's own helper is important too.
      if (d.important && !forced && !/\.has-text-(grey|danger)$/.test(d.parent.selector)) problems.push(`${d.prop}: !important`)
      for (const selector of splitSelectors(d.parent.selector)) {
        const weight = specificity(selector)
        // Not the private variables that a recipe keeps on a control.
        const onPage = /^(:root|\[data-|\.theme-|$)/.test(stripWhere(selector))
        if ((d.prop.startsWith('--buefy-') || (onPage && d.prop.startsWith('--_buefy-'))) && weight.some(Boolean)) problems.push(`${selector}: a token must have no weight`)
        // Rules for <html> weigh as much as Bulma's :root. tests/contract.test.mjs checks
        // that every other selector is one of Buefy's, apart from its :where() parts.
        if (/^(:root|\[data-|\.theme-)/.test(stripWhere(selector)) && weight[1] > 1) problems.push(`${selector}: heavier than :root`)
      }
    })
    assert.deepEqual([...new Set(problems)], [])
  })
}

test('manifest: themes match the package exports and the files on disk', () => {
  assert.equal(manifest.name, pkg.name)
  assert.equal(manifest.version, pkg.version)
  assert.equal(manifest.license, pkg.license)

  const exported = Object.keys(pkg.exports)
    .filter((k) => k.startsWith('./') && !['./manifest', './package.json'].includes(k))
    .map((k) => k.slice(2))
    .sort()
  assert.deepEqual(manifest.themes.map((t) => t.name).sort(), exported)
  assert.deepEqual(manifest.activation.multiTheme.values.slice().sort(), exported)

  for (const theme of manifest.themes) {
    assert.equal(theme.import, `${pkg.name}/${theme.name}`)
    assert.ok(`./${theme.name}` in pkg.exports, `${theme.name} must be an export`)
    assert.ok(theme.summary.length > 20)
    assert.equal(theme.size.bytes, statSync(path.join(root, 'dist', `${theme.name}.css`)).size)
  }
  assert.equal(manifest.all.import, pkg.name)
  assert.equal(manifest.all.size.bytes, statSync(path.join(root, 'dist/all.css')).size)
  assert.equal(manifest.activation.multiTheme.attribute, 'data-buefy-theme')
  assert.equal(manifest.requires.buefy, pkg.peerDependencies.buefy)
  assert.match(manifest.disclaimer, /not affiliated/i)
})

test('manifest: token list is the schema, and the themes together set every token', () => {
  assert.ok(manifest.tokens.length >= 25)
  for (const token of manifest.tokens) {
    assert.match(token.property, /^--buefy-/)
    assert.equal(token.property, `--buefy-${token.name}`)
    assert.ok(token.description.length > 5, `${token.name} needs a description`)
  }
  // No token is documented but unused.
  const all = declared(read('dist/all.css') + SHEETS['all recipes'])
  const unused = manifest.tokens.map((t) => t.property).filter((p) => !all.has(p))
  assert.deepEqual(unused, [])
})

test('README: documents every public token, and only tokens that exist', () => {
  const readme = read('README.md')
  const documented = new Set([...readme.matchAll(/^\| `(--buefy-[\w-]+)` \|/gm)].map((m) => m[1]))
  const actual = new Set(manifest.tokens.map((t) => t.property))
  assert.deepEqual([...actual].filter((p) => !documented.has(p)), [], 'tokens missing from the README table')
  assert.deepEqual([...documented].filter((p) => !known.has(p)), [], 'README documents tokens that do not exist')
})

test('README: every screenshot it links exists', () => {
  const readme = read('README.md')
  const images = [...readme.matchAll(/raw\.githubusercontent\.com\/buefy\/themes\/main\/(docs\/images\/[\w-]+\.png)/g)].map((m) => m[1])
  assert.equal(images.length, 1 + 2 * themeNames.length)
  for (const image of images) assert.ok(statSync(path.join(root, image)).size > 10_000, image)
})
