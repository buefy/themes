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
import { compileSass, root, splitSelectors, stripWhere } from './helpers.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

function normalize(selector) {
  return selector
    .replace(/\s+/g, ' ')
    .replace(/\( /g, '(')
    .replace(/::(before|after)/g, ':$1')
    .replace(/="([^"]*)"/g, '=$1')
    // The minifier prints :nth-child(even) like this.
    .replace(/\(2n\)/g, '(even)')
    // .is-danger.input is .input.is-danger
    .replace(/(\.[\w-]+){2,}(?![\w-]*\()/g, (classes) => classes.match(/\.[\w-]+/g).sort().join(''))
    .trim()
}
const byNormalized = (table) => Object.fromEntries(Object.entries(table).map(([selector, props]) => [normalize(selector), props]))

// Rules that add behaviour Buefy never had, so there is nothing upstream to match.
const ADDITIONS = new Set([
  '.switch input[type=checkbox]:focus-visible + .check',
  // glass: opt-in frosted navbar (a class Buefy does not define)
  '.navbar.is-glass',
  '.navbar.is-glass:not(.is-fixed-top):not(.is-fixed-bottom)',
  '.navbar.is-glass:before',
  // The arrows in a datepicker read the variables of :root.
  '.datepicker .pagination-previous',
  '.datepicker .pagination-next',
  // A class of Bulma's docs that has no rule since version 1.
  '.heading',
  '+ .title:not(:last-child)',
  // The layer with the blur of a dialog.
  '.modal-card:before',
  // The color wash, a layer behind the page.
  ':before',
  // Bulma has links in tables only for selected rows.
  '.table td a'
].map(normalize))

// Properties we set on a selector that Buefy has, but without that property. The
// selector must still exist.
const ANY = ['*']
const SELECTOR_ONLY = byNormalized({
  '.modal-card': ANY,
  '.menu-list': ['background-color', 'border-radius'],
  '.panel-heading': ['--bulma-strong-color'],
  // Buefy makes it fill the screen; the corners come from the theme.
  '.modal.is-full-screen > .animation-content > .modal-card': ['border-radius'],
  '.dropdown-content': ANY,
  // Notices set `background:` (shorthand); we set background-color + backdrop-filter.
  '.notices .toast': ANY,
  '.notices .snackbar': ANY,
  '.datepicker .dropdown-content': ['-webkit-backdrop-filter', 'backdrop-filter'],
  // What Bulma leaves to the browser, or sets on a parent.
  '.box': ['border'],
  '.card': ['border'],
  '.panel': ['border', 'background-color'],
  '.b-clockpicker .card': ANY,
  '.b-clockpicker .dropdown-content': ['padding'],
  '.dropdown-item': ['border-radius'],
  'a.dropdown-item': ['padding'],
  'button.dropdown-item': ['padding'],
  '.tabs li a': ['font-weight'],
  '.title': ['letter-spacing'],
  '.subtitle': ['letter-spacing'],
  '.modal-card-title': ['font-weight', 'letter-spacing'],
  '.card-header-title': ['letter-spacing'],
  '.menu-label': ['font-weight'],
  '.table thead th': ['text-transform', 'font-size', 'font-weight', 'letter-spacing'],
  '.button': ['transform'],
  // The text of the whole fill, which is not readable on half of it.
  '.datepicker .datepicker-table .datepicker-body .datepicker-cell.is-selected.is-within-selected': ['color'],
  body: ['font-variant-numeric']
})

// Selectors of the recipes for what Buefy has no rule for: bars and layers, states that it
// does not show, and parts of a control that it leaves alone. The classes must exist.
const COLORS = '.is-primary, .is-link, .is-info, .is-success, .is-warning, .is-danger'
const OWN = new Set([
  'a.navbar-item:before',
  '.navbar-link:before',
  '.menu-list a:before',
  '.menu-list button:before',
  '.menu-list .menu-item:before',
  '.tabs li a:after',
  '.navbar:before',
  // Buefy: no fill. On a color they need one.
  ':is(.pagination-previous, .pagination-next, .pagination-link)',
  '.b-sidebar .sidebar-content.is-static:before',
  '.b-checkbox.checkbox input[type=checkbox]:focus-visible + .check',
  '.b-radio.radio input[type=radio]:focus-visible + .check',
  '.b-tabs .tabs li a:focus-visible',
  '.b-table .table tr.is-selected td.is-sticky',
  '.table tr td',
  '.tabs li a',
  '+ .card-content',
  '+ .message-body',
  '.taginput .is-focused.taginput-container',
  // Weighs like .navbar, which Buefy has on the same element.
  '.sidebar-content',
  '.sidebar-content:before',
  '.message .media',
  '.message .media-left .icon.is-large',
  '.message .media-left .icon.is-large > i',
  '.message .media-left .icon.is-large > i:before',
  ...COLORS.split(', ').map((color) => `.message .media-left .icon${color}`),
  // Bulma has this per color, and the attribute first.
  `.button:is(${COLORS})[disabled]`,
  `fieldset[disabled] .button:is(${COLORS})`
].map(normalize))
// Bulma reads these on the component and declares them on a parent.
const INHERITED = new Set([
  '--bulma-arrow-color',
  '--bulma-navbar-item-background-l-delta',
  '--bulma-strong-color',
  '--bulma-label-color',
  '--bulma-card-radius',
  // On .b-tabs, from variables that only .tabs has.
  '--bulma-tabs-toggle-link-focus-active-background-color',
  '--bulma-tabs-toggle-link-focus-active-border-color',
  '--bulma-tabs-toggle-link-focus-background-color',
  '--bulma-tabs-toggle-link-focus-border-color',
  // Declared for a step with a color only.
  '--bulma-step-previous-color'
])

// Variables that Buefy declares but never reads, so setting them has no effect today.
// Any other variable without a reader is a mistake, or was dropped upstream.
const NEVER_READ = new Set(['--bulma-notices-box-shadow', '--bulma-text-title-l', '--bulma-grey-dark', '--bulma-grey-darker', '--bulma-scheme-brightness', '--bulma-background-hover', '--bulma-background-active', '--bulma-scheme-invert-bis', '--bulma-scheme-invert-ter'])
// Bulma's palette of a color: Buefy reads some of the shades, apps may read any.
const PALETTE = /^--bulma-(primary|link|info|success|warning|danger|white|black|light|dark|text)(-|$)/

// Longhands we set where Buefy declares the shorthand (or the longhand itself).
const ACCEPTED_UPSTREAM = {
  'transition-timing-function': ['transition', 'transition-timing-function']
}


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
      // Also without :where(), which ours are compared without. Buefy 3.6 has it in its
      // rules for pages from right to left.
      for (const key of new Set([normalize(sel), stripWhere(normalize(sel))])) {
        if (!bySelector.has(key)) bySelector.set(key, new Set())
        props.forEach((p) => bySelector.get(key).add(p))
      }
    }
  })
  const classes = new Set([...bySelector.keys()].flatMap((s) => s.match(/\.[a-z][\w-]*/gi) ?? []))
  return { css, bySelector, allProps, classes, read: readVars(css) }
}

// Names of all variables that a stylesheet reads.
const readVars = (css) => new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]))

const upstream = indexBuefy()
console.log(`# contract with buefy ${version}`)

// Our selector without the parts that only say where the theme applies.
function stripHost(selector) {
  return stripWhere(normalize(selector)).replace(/^(:root|\[data-buefy-theme\])/, '').trim()
}

// The theme host and its light/dark variants all set Bulma's root variables again.
const HOST = /^(|\[data-theme(=[\w-]+)?\]|\.theme-(light|dark)|(:not\([^)]*\))+)$/

const fixture = (code) => compileSass(`@use "src/kit"; @use "tests/fixtures/looks"; ${code}`)
const SHEETS = {
  ...Object.fromEntries([...themeNames, 'all'].map((name) => [name, readFileSync(path.join(root, 'dist', `${name}.css`), 'utf8')])),
  // Every row of the kit's tables, also those that no published theme uses yet.
  'the kit': fixture('@include kit.theme(looks.$dense);')
}
// Recipes style more of a control than Buefy does. Where they are used, the selectors
// count, not the properties. That includes the published themes: since they pick kinds of
// controls, they set borders, sizes and shadows where Buefy leaves them to the browser, and
// a list of these would only repeat the recipes. What such a property does is checked in a
// browser by the tests of the recipes. The variables (--bulma-*) are compared everywhere,
// and the tables of the kit, which replace single rules of Buefy, property by property.
const TABLES_ONLY = new Set(['the kit'])
const COLUMNS = Object.fromEntries(['elevated', 'fluent', 'glass', 'compact'].map((name) => [`the recipes of ${name}`, compileSass(`@use "src/kit"; @use "tests/fixtures/columns"; @include kit.theme(columns.$${name});`)]))

for (const [theme, css] of Object.entries({ ...SHEETS, ...COLUMNS })) {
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
          // System colors and states have no counterpart in Buefy. The classes must exist.
          for (const [name] of base.matchAll(/\.[\w-]+/g)) if (!upstream.classes.has(name)) problems.push(`${base}: ${name} no longer exists in Buefy`)
          continue
        }
        if (!TABLES_ONLY.has(theme) && base && !HOST.test(rel)) {
          // An island sets every variable of a mode, whatever the element is.
          if (mapped.some((d) => d.prop === '--bulma-scheme-main-l')) continue
          if (OWN.has(rel)) {
            for (const [name] of rel.matchAll(/\.[a-z][\w-]*/g)) if (!upstream.classes.has(name)) problems.push(`${rel}: ${name} no longer exists in Buefy`)
            continue
          }
          if (!known) problems.push(`${rel}: selector no longer exists in Buefy`)
          else for (const d of mapped) if (d.prop.startsWith('--bulma-') && !known.has(d.prop) && !INHERITED.has(d.prop)) problems.push(`${rel}: Buefy no longer declares ${d.prop} on this selector`)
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
