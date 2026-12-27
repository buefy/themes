// Contract test: what the themes expect from Buefy's CSS. Every selector must exist,
// every variable must be declared on that selector, and every variable must be read
// somewhere. Catches upstream renames before users do.
//
// It checks one Buefy: the installed one, or the package in BUEFY_DIR. Run it against
// the lowest and the newest version the peer range allows:
//
//   npm i buefy@3.1.0 --no-save && npm run test:contract
//   BUEFY_DIR=/path/to/node_modules/buefy npm run test:contract
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import postcss from 'postcss'
import { compileSass, root, splitSelectors } from './helpers.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

// Rules that add behaviour Buefy never had, so there is nothing upstream to match.
const ADDITIONS = new Set([
  '.switch input[type=checkbox]:focus-visible + .check',
  // glass: opt-in frosted navbar (a class Buefy does not define)
  '.navbar.is-glass',
  '.navbar.is-glass:not(.is-fixed-top):not(.is-fixed-bottom)',
  '.navbar.is-glass:before'
])

// Properties we set on a selector that Buefy has, but without that property. The
// selector must still exist.
const ANY = ['*']
const SELECTOR_ONLY = {
  '.modal-card': ANY,
  '.dropdown-content': ANY,
  // Notices set `background:` (shorthand); we set background-color + backdrop-filter.
  '.notices .toast': ANY,
  '.notices .snackbar': ANY,
  '.datepicker .dropdown-content': ['-webkit-backdrop-filter', 'backdrop-filter'],
  // What Bulma leaves to the browser, or sets on a parent.
  '.box': ['border'],
  '.card': ['border'],
  '.dropdown-item': ['border-radius'],
  'a.dropdown-item': ['padding'],
  'button.dropdown-item': ['padding'],
  '.title': ['letter-spacing'],
  '.subtitle': ['letter-spacing'],
  '.modal-card-title': ['font-weight', 'letter-spacing'],
  '.card-header-title': ['letter-spacing'],
  '.menu-label': ['font-weight'],
  '.table thead th': ['text-transform', 'font-size', 'font-weight', 'letter-spacing'],
  '.button': ['transform'],
  body: ['font-variant-numeric'],
  '': ['background-attachment']
}

// Variables that Buefy declares but never reads, so setting them has no effect today.
// Any other variable without a reader is a mistake, or was dropped upstream.
const NEVER_READ = new Set(['--bulma-notices-box-shadow', '--bulma-text-title-l', '--bulma-grey-dark', '--bulma-grey-darker', '--bulma-scheme-brightness'])
// Bulma's palette of a color: Buefy reads some of the shades, apps may read any.
const PALETTE = /^--bulma-(primary|link|info|success|warning|danger|white|black|light|dark|text)(-|$)/

// Longhands we set where Buefy declares the shorthand (or the longhand itself).
const ACCEPTED_UPSTREAM = {
  'transition-timing-function': ['transition', 'transition-timing-function']
}

const normalize = (selector) =>
  selector.replace(/\s+/g, ' ').replace(/::(before|after)/g, ':$1').replace(/="([^"]*)"/g, '=$1').trim()

const buefyDir = process.env.BUEFY_DIR ?? path.join(root, 'node_modules/buefy')
const { version } = JSON.parse(readFileSync(path.join(buefyDir, 'package.json'), 'utf8'))

function indexBuefy() {
  const css = readFileSync(path.join(buefyDir, 'dist/css/buefy.css'), 'utf8')
  const bySelector = new Map() // selector -> Set(props)
  const allProps = new Set()
  postcss.parse(css).walkRules((rule) => {
    const props = []
    rule.walkDecls((d) => props.push(d.prop))
    props.forEach((p) => allProps.add(p))
    for (const sel of rule.selectors) {
      const key = normalize(sel)
      if (!bySelector.has(key)) bySelector.set(key, new Set())
      props.forEach((p) => bySelector.get(key).add(p))
    }
  })
  // Without :hover and the like, for rules that only need the element to exist.
  const selectors = new Set([...bySelector.keys()].flatMap((s) => [s, s.replace(/:(checked|hover|focus|before)\b/g, '')]))
  return { css, bySelector, allProps, selectors, read: readVars(css) }
}

// Names of all variables that a stylesheet reads.
const readVars = (css) => new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]))

const upstream = indexBuefy()
console.log(`# contract with buefy ${version}`)

// Our selector without the parts that only say where the theme applies: the doubled
// :root of the first structure, and every :where() of the kit.
function stripHost(selector) {
  let result = normalize(selector).replace(/^:root:root(\[data-buefy-theme=[^\]]+\])?/, '')
  for (let at; (at = result.search(/:where\(/)) >= 0; ) {
    let end = at + 7
    for (let depth = 1; depth; end++) depth += { '(': 1, ')': -1 }[result[end]] ?? 0
    result = result.slice(0, at) + result.slice(end)
  }
  return result.replace(/^(:root|\[data-buefy-theme\])/, '').trim()
}

// The theme host and its light/dark variants all set Bulma's root variables again.
const HOST = /^(|\[data-theme(=[\w-]+)?\]|\.theme-(light|dark)|(:not\([^)]*\))+)$/

const fixture = (code) => compileSass(`@use "src/kit"; @use "tests/fixtures/looks"; ${code}`)
const SHEETS = {
  ...Object.fromEntries([...themeNames, 'all'].map((name) => [name, readFileSync(path.join(root, 'dist', `${name}.css`), 'utf8')])),
  // Every row of the kit's tables, also those that no published theme uses yet.
  'the kit': fixture('@include kit.theme(looks.$dense);')
}

for (const [theme, css] of Object.entries(SHEETS)) {
  test(`${theme}: overrides match the selectors and variables Buefy declares`, () => {
    const problems = []
    let checked = 0

    postcss.parse(css).walkRules((rule) => {
      const decls = []
      rule.walkDecls((d) => decls.push(d))
      const mapped = decls.filter((d) => !/^--_?buefy-/.test(d.prop))
      if (!mapped.length) return // token-emitting rule

      for (const selector of splitSelectors(rule.selector)) {
        const rel = stripHost(selector)
        if (ADDITIONS.has(rel)) continue
        // Ignore trailing :not(...) exclusions we add when looking the selector up.
        const base = rel.replace(/(:not\([^)]*\))+$/, '')
        const known = upstream.bySelector.get(rel) ?? upstream.bySelector.get(base)
        checked++
        if (rule.parent.params?.includes('forced-colors')) {
          // System colors have no counterpart in Buefy. The elements must exist.
          if (!upstream.selectors.has(base.replace(/:is\([^)]*\)/, ''))) problems.push(`${base}: selector no longer exists in Buefy`)
          continue
        }
        const only = SELECTOR_ONLY[base] ?? []
        if (base && only.length && !known) problems.push(`${base}: selector no longer exists in Buefy`)
        for (const d of mapped) {
          if (only === ANY || only.includes(d.prop)) continue
          const accepted = ACCEPTED_UPSTREAM[d.prop] ?? [d.prop]
          if (HOST.test(rel)) {
            if (!accepted.some((p) => upstream.allProps.has(p))) problems.push(`${rel || ':root'}: ${d.prop} is not declared anywhere in Buefy`)
          } else if (!accepted.some((p) => known?.has(p))) {
            problems.push(`${rel}: Buefy no longer declares ${d.prop} on this selector`)
          }
        }
      }
    })

    // A variable may also be read by the theme itself (--bulma-radius-large on .card).
    const read = readVars(css)
    postcss.parse(css).walkDecls(/^--bulma-/, (d) => {
      if (!upstream.read.has(d.prop) && !read.has(d.prop) && !NEVER_READ.has(d.prop) && !PALETTE.test(d.prop)) problems.push(`${d.prop}: set, but nothing in Buefy reads it`)
    })

    assert.ok(checked > 20, `expected to check many pairs, checked ${checked}`)
    assert.deepEqual([...new Set(problems)], [], `with buefy ${version}`)
  })
}

// --- the tables in src/kit/_bulma.scss ------------------------------------------------

const table = (expression) => {
  const css = compileSass(`@use "sass:map"; @use "src/kit/bulma"; a { @each $name, $value in ${expression} { --bulma-#{$name}: #{$value}; } }`)
  const vars = {}
  postcss.parse(css).walkDecls((d) => (vars[d.prop] = d.value.replace(/\s+/g, ' ')))
  return vars
}
const declaredIn = (...selectors) => {
  const vars = {}
  postcss.parse(upstream.css).walkRules((rule) => {
    const where = rule.parent.type === 'atrule' ? `@${rule.parent.params} ` : ''
    if (selectors.includes(where + normalize(rule.selector).replace(/, /g, ','))) rule.walkDecls((d) => (vars[d.prop] = d.value.replace(/\s+/g, ' ')))
  })
  return vars
}
const pick = (vars, names) => Object.fromEntries(names.map((name) => [name, vars[name]]))

test("the kit knows everything that Bulma's dark mode changes, and the light values", () => {
  const dark = declaredIn('@(prefers-color-scheme: dark) :root')
  const modes = table('map.get(bulma.$modes, dark)')
  const derived = table('bulma.$derived')
  assert.ok(Object.keys(dark).length > 40)
  assert.deepEqual(Object.keys(dark).filter((name) => !(name in modes) && !(name in derived)), [], 'missing in bulma.$modes')
  assert.deepEqual(modes, pick(dark, Object.keys(modes)))
  const light = table('map.get(bulma.$modes, light)')
  assert.deepEqual(Object.keys(light), Object.keys(modes))
  assert.deepEqual(light, pick(declaredIn('[data-theme=light],.theme-light'), Object.keys(light)))
})

test('the kit builds the same colors as Bulma from the variables of a mode', () => {
  const dark = declaredIn('[data-theme=dark],.theme-dark')
  const derived = table('bulma.$derived')
  const modes = table('map.get(bulma.$modes, dark)')
  assert.deepEqual(derived, pick(dark, Object.keys(derived)))
  // Bulma's focus settings are not colors; the kit sets those the look decides.
  const missing = Object.keys(dark).filter((name) => !(name in derived) && !(name in modes) && !/^--bulma-focus-/.test(name))
  assert.deepEqual(missing, [], 'missing in bulma.$derived')
  for (const name of ['primary', 'info']) {
    const palette = table(`bulma.palette("${name}")`)
    assert.deepEqual(palette, pick(declaredIn('[data-theme=light],.theme-light'), Object.keys(palette)))
  }
})
