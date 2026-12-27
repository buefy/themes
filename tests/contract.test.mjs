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
import { root } from './helpers.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

// Rules that add behaviour Buefy never had, so there is nothing upstream to match.
const ADDITIONS = new Set([
  '.switch input[type=checkbox]:focus-visible + .check',
  // glass: opt-in frosted navbar (a class Buefy does not define)
  '.navbar.is-glass',
  '.navbar.is-glass:not(.is-fixed-top):not(.is-fixed-bottom)',
  '.navbar.is-glass:before'
])

// Selectors Buefy/Bulma define, but without the property we add (e.g. no
// default modal-card shadow). The selector itself must still exist upstream.
const SELECTOR_ONLY = new Set([
  '.modal-card',
  '.dropdown-content',
  // Notices set `background:` (shorthand); we set background-color + backdrop-filter.
  '.notices .toast',
  '.notices .snackbar'
])

// Variables that Buefy declares but never reads, so setting them has no effect today.
// Any other variable without a reader is a mistake, or was dropped upstream.
const NEVER_READ = new Set(['--bulma-notices-box-shadow'])
// Bulma's palette of a color: Buefy reads some of the shades, apps may read any.
const PALETTE = /^--bulma-(primary|link)(-|$)/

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
  return { bySelector, allProps, read: readVars(css) }
}

// Names of all variables that a stylesheet reads.
const readVars = (css) => new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]))

const upstream = indexBuefy()
console.log(`# contract with buefy ${version}`)
// Strip the specificity host prefix our output adds.
const stripHost = (sel) => normalize(sel).replace(/^:root:root(\[data-buefy-theme=[^\]]+\])?/, '').trim()

for (const theme of [...themeNames, 'all']) {
  test(`${theme}: overrides match the selectors and variables Buefy declares`, () => {
    const css = readFileSync(path.join(root, 'dist', `${theme}.css`), 'utf8')
    const problems = []
    let checked = 0

    postcss.parse(css).walkRules((rule) => {
      const decls = []
      rule.walkDecls((d) => decls.push(d))
      const mapped = decls.filter((d) => !d.prop.startsWith('--buefy-'))
      if (!mapped.length) return // token-emitting rule

      for (const selector of rule.selectors) {
        const rel = stripHost(selector)
        if (ADDITIONS.has(rel)) continue
        // Ignore trailing :not(...) exclusions we add when looking the selector up.
        const base = rel.replace(/(:not\([^)]*\))+$/, '')
        const known = upstream.bySelector.get(rel) ?? upstream.bySelector.get(base)
        if (SELECTOR_ONLY.has(base)) {
          checked++
          if (!upstream.bySelector.has(base)) problems.push(`${base}: selector no longer exists in Buefy`)
          continue
        }
        for (const d of mapped) {
          checked++
          // The theme host and its light/dark variants (data-theme, .theme-*,
          // the system-dark :not() form) all re-register Bulma's root variables.
          const hostLevel =
            rel === '' ||
            /^\[data-theme(=(light|dark))?\]$/.test(rel) ||
            /^\.theme-(light|dark)$/.test(rel) ||
            /^(:not\([^)]*\))+$/.test(rel)
          const accepted = ACCEPTED_UPSTREAM[d.prop] ?? [d.prop]
          if (hostLevel) {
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
