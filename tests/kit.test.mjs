// The parts of src/kit that need no browser: what a look may say, the selectors, and
// the color math.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import postcss from 'postcss'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import * as sass from 'sass'
import * as sassOldest from 'sass-oldest'
import { compileSass, evaluateSass, root, specificity, splitSelectors } from './helpers.mjs'
import { checkThemePlaces } from '../scripts/theme-places.mjs'
import { themeNames } from '../scripts/theme-names.mjs'
import { contrast, luminance, parseRgb } from './color.mjs'

// --- schema -------------------------------------------------------------------

const SCHEMA = '@use "sass:map"; @use "src/kit/schema";'
const resolve = (look, path) => evaluateSass(`map.get(schema.resolve(${look}), ${path})`, SCHEMA)

test('schema: a look says what it decides, everything else stays null', () => {
  assert.equal(resolve('(shape: (control: 4px))', 'shape, control'), '4px')
  assert.equal(resolve('(shape: (control: 4px))', 'shape, small'), 'null')
  assert.equal(resolve('()', 'accent'), 'none')
})

test('schema: a look can start from another look', () => {
  const look = 'schema.resolve((shape: (small: 1px)), schema.resolve((shape: (control: 4px))))'
  assert.equal(evaluateSass(`map.get(${look}, shape, control)`, SCHEMA), '4px')
  assert.equal(evaluateSass(`map.get(${look}, shape, small)`, SCHEMA), '1px')
})

test('schema: an accent can replace "none", and "none" can replace an accent', () => {
  assert.equal(resolve('(accent: (light: red))', 'accent, light'), 'red')
  assert.equal(resolve('(accent: (light: red))', 'accent, dark'), 'null')
  assert.equal(evaluateSass('map.get(schema.resolve((accent: none), schema.resolve((accent: (light: red)))), accent)', SCHEMA), 'none')
})

for (const [name, look, message] of [
  ['unknown topic', '(colour: red)', /Unknown key "colour"/],
  ['unknown key', '(shape: (round: 1px))', /Unknown key "shape\.round".*Known here/],
  ['unknown accent key', '(accent: (lihgt: red))', /Unknown key "accent\.lihgt"/],
  ['value where a map belongs', '(shape: 4px)', /"shape" must be a map/],
  ['unknown kind', '(palette: (outlined: dotted))', /"palette\.outlined" must be one of/],
  ['unknown surface', '(material: (surfaces: (box,)))', /"material\.surfaces" knows/],
  ['token in one mode only', '(depth: (light: (1: none)))', /"depth\.light\.1" and "depth\.dark\.1" need a value both/],
  ['a color for a corner', '(shape: (control: red))', /"shape\.control" must be a length, not red/],
  ['a corner without a unit', '(shape: (control: 5))', /"shape\.control" must be a length/],
  ['a time without a unit', '(motion: (fast: 5))', /"motion\.fast" must be a time, not 5/],
  ['a length for a time', '(motion: (slow: 5px))', /"motion\.slow" must be a time/],
  ['a number for a curve', '(motion: (enter: 1))', /"motion\.enter" must be an easing/],
  ['a number for a surface', '(palette: (light: (page: 90%), dark: (page: 10%)))', /"palette\.light\.page" must be a color/],
  ['an accent in percent', '(accent: (light: 60%))', /"accent\.light" must be a color/],
  ['one wrong item in a list', '(density: (cell-padding: 1rem 5))', /"density\.cell-padding" must be a length/],
  ['neutral grays without a neutral', '(palette: (grays: neutral))', /needs a color in "palette\.neutral"/]
]) {
  test(`schema: ${name} stops the build`, () => assert.throws(() => resolve(look, 'shape'), message))
}

test('schema: variables, calculations, 0 and keywords are fine', () => {
  const look = '(shape: (control: var(--x), small: 0, item: calc(1px + 1em), tag: 50%), type: (heading-tracking: normal), palette: (light: (page: var(--bulma-background), border: currentcolor), dark: (page: color-mix(in srgb, red, blue))), motion: (fast: 0.1s, enter: steps(3)))'
  assert.equal(resolve(look, 'shape, small'), '0')
})

// --- scope --------------------------------------------------------------------

const scope = (call) => compileSass(`@use "src/kit/scope"; @include scope.${call} { x: y }`)
const selectorsOf = (css) => {
  const found = []
  postcss.parse(css).walkRules((rule) => found.push(...splitSelectors(rule.selector)))
  return found
}

test('scope: every block weighs like the Bulma block it follows, with and without a name', () => {
  for (const names of ['null', '"a"', '("a", "b")']) {
    for (const call of [`root(${names})`, `light(${names})`, `dark-auto(${names})`, `undo-dark-auto(${names})`, `dark(${names})`, `own-dark(${names}, $dark-themes: ("night",))`]) {
      for (const selector of selectorsOf(scope(call))) assert.deepEqual(specificity(selector), [0, 1, 0], `${call}: ${selector}`)
    }
  }
})

test('scope: tokens weigh nothing', () => {
  for (const names of ['null', '"a"']) {
    for (const call of ['root', 'light', 'dark-auto', 'dark']) {
      for (const selector of selectorsOf(scope(`${call}(${names}, false)`))) assert.deepEqual(specificity(selector), [0, 0, 0], selector)
    }
  }
})

test('scope: component rules keep their own weight', () => {
  for (const names of ['null', '"a"', '("a", "b")']) {
    const css = compileSass(`@use "src/kit/scope"; @include scope.within(${names}) { .a .b { x: y } }`)
    assert.deepEqual(selectorsOf(css).map(specificity), [[0, 2, 0]])
  }
})

test('scope: with a name, every selector asks for the attribute on <html>', () => {
  for (const call of ['root("a")', 'light("a")', 'dark-auto("a")', 'undo-dark-auto("a")', 'dark("a")']) {
    for (const selector of selectorsOf(scope(call))) assert.match(selector, /:root:is\(\[data-buefy-theme="?a"?\]\)/)
  }
})

// --- color --------------------------------------------------------------------

const COLOR = '@use "sass:map"; @use "src/kit/color";'
const SAMPLES = ['#0f6cbd', '#479ef5', '#7957d5', '#ffb900', '#107c10', '#000000', '#ffffff', '#767676', '#e3008c', '#010203', '#00d1b2']
const js = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`
const close = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, `${message}: ${a} and ${b}`)

test('color: luminance and contrast are the WCAG ones', () => {
  for (const hex of SAMPLES) {
    close(Number(evaluateSass(`color.luminance(${hex})`, COLOR)), luminance(parseRgb(js(hex))), hex)
    for (const other of ['#ffffff', '#0f6cbd']) close(Number(evaluateSass(`color.contrast(${hex}, ${other})`, COLOR)), contrast(js(hex), js(other)), `${hex} on ${other}`)
  }
})

test('color: parts() keeps the hue of a gray that was written with one', () => {
  assert.equal(evaluateSass('color.parts(hsl(221, 0%, 50%))', COLOR), '(h: 221, s: 0, l: 50)')
  assert.equal(evaluateSass('color.parts(#767676)', COLOR), '(h: 0, s: 0, l: 46.3)')
})

// Every hue in four saturations and seven lightnesses.
const GRID = []
for (let h = 0; h < 360; h += 15) for (const s of [0, 30, 60, 100]) for (const l of [10, 25, 40, 50, 60, 75, 90]) GRID.push([h, s, l])
const hsl = ([h, s, l]) => {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  const f = (n) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return `rgb(${f(0)}, ${f(8)}, ${f(4)})`
}
// One Sass run for the whole grid: 672 separate ones take a minute.
const gridOf = (call) => {
  const css = compileSass(`@use "src/kit/color"; a { @each $h, $s, $l in (${GRID.map((c) => c.join(' ')).join(', ')}) { v: ${call}; } }`)
  return [...css.matchAll(/v: ([\d.]+)%/g)].map((m) => Number(m[1]))
}

for (const ink of [0, 3, 6]) {
  test(`color: text on any accent has at least 4.5:1, with ink ${ink}%`, () => {
    const result = gridOf(`color.on-l(hsl($h, $s * 1%, $l * 1%), ${ink}%)`)
    assert.equal(result.length, GRID.length)
    GRID.forEach((c, i) => {
      const ratio = contrast(hsl([c[0], c[1], result[i]]), hsl(c))
      assert.ok(ratio >= 4.5, `hsl(${c}) with text ${result[i]}%: ${ratio.toFixed(2)}`)
    })
  })
}

for (const [mode, surface] of [['light', [0, 0, 96]], ['dark', [221, 14, 14]]]) {
  test(`color: any accent becomes readable text on the ${mode} surface`, () => {
    const bg = `hsl(${surface[0]}, ${surface[1]}%, ${surface[2]}%)`
    const result = gridOf(`color.text-l(hsl($h, $s * 1%, $l * 1%), ${mode}, color.text-limit(${bg}, ${mode}))`)
    GRID.forEach((c, i) => {
      const ratio = contrast(hsl([c[0], c[1], result[i]]), hsl(surface))
      assert.ok(ratio >= 4.5, `hsl(${c}) as text ${result[i]}%: ${ratio.toFixed(2)}`)
    })
  })
}

test('color: a look can ask for a darker text shade in light mode and a lighter one in dark mode', () => {
  const at = (mode, bound) => evaluateSass(`color.text-l(#0f6cbd, ${mode}, color.text-limit(${mode === 'light' ? 'white' : 'black'}, ${mode}), ${bound})`, COLOR)
  assert.equal(at('light', '30%'), '30%')
  assert.notEqual(at('light', '90%'), '90%')
  assert.equal(at('dark', '80%'), '80%')
  assert.notEqual(at('dark', '10%'), '10%')
})

test("the shades of an accent are those Bulma's Sass builds", () => {
  for (const color of ['hsl(209, 85%, 40%)', 'hsl(209, 90%, 61%)', '#7957d5', '#ffb900', '#107c10', '#767676', '#d13438']) {
    const bulma = compileSass(`@use "bulma/sass/utilities/css-variables" as cv; a { @include cv.generate-color-palette("x", ${color}); }`)
    const declared = Object.fromEntries([...bulma.matchAll(/--bulma-x-(\d+(?:-invert)?-l): ([^;]+);/g)].map((m) => [m[1], m[2]]))
    const value = (name) => parseFloat(declared[name].replace(/var\(--bulma-x-([\d-]+l)\)/, (_, other) => declared[other]))
    const shades = [...evaluateSass(`color.shades(${color})`, '@use "src/kit/color";').matchAll(/"(\d+)": \(([\d.]+)%, ([\d.]+)%\)/g)]
    assert.equal(shades.length, 21)
    for (const [, name, l, invert] of shades) assert.deepEqual([+l, +invert], [value(`${name}-l`), value(`${name}-invert-l`)], `${color}, shade ${name}`)
  }
})

test('the oldest supported Sass builds every entry, without warnings', () => {
  // Imported by name, as an app does: Sass before 1.72 does not find the entries that way.
  const app = mkdtempSync(path.join(tmpdir(), 'buefy-themes-sass-'))
  try {
    mkdirSync(path.join(app, 'node_modules/@buefy'), { recursive: true })
    symlinkSync(root, path.join(app, 'node_modules/@buefy/themes'))
    symlinkSync(path.join(root, 'node_modules/bulma'), path.join(app, 'node_modules/bulma'))
    for (const entry of ['/elevated"', '/fluent"', '/glass"', '/compact"', '"', '/fluent" with ($accent: #7957d5, $accent-dark: #b39cf0)', '/fluent" with ($accent: #ffb900)']) {
      const warnings = []
      const [old, current] = [sassOldest, sass].map(
        (s) => s.compileString(`@use "pkg:@buefy/themes${entry};`, { importers: [new s.NodePackageImporter(app)], logger: { warn: (message) => warnings.push(message) } }).css
      )
      assert.deepEqual(warnings, [])
      // Rounding differs a little between versions, and hsl(h s l / a) with variables may
      // come out with commas; the declarations must not differ.
      const shape = (css) => css.replace(/[\d.]+/g, '0').replace(/\s*[,/]\s*|\s+/g, ' ')
      assert.equal(shape(old), shape(current), entry)
    }
  } finally {
    rmSync(app, { recursive: true })
  }
})

test('a theme that is missing in one of its places stops the build', () => {
  const copy = mkdtempSync(path.join(tmpdir(), 'buefy-themes-places-'))
  try {
    cpSync(path.join(root, 'src'), path.join(copy, 'src'), { recursive: true })
    for (const file of ['package.json', 'size-budget.json']) cpSync(path.join(root, file), path.join(copy, file))
    checkThemePlaces(copy, themeNames)
    writeFileSync(path.join(copy, 'src/entries/_paper.scss'), '')
    assert.throws(() => checkThemePlaces(copy, themeNames), (error) => {
      assert.equal(error.message.match(/theme "paper" is missing/g).length, 5)
      for (const place of ['src/looks/_NAME.scss', 'src/entries/_all.scss', 'scripts/build.mjs', 'package.json', 'size-budget.json', 'Adding a theme']) assert.ok(error.message.includes(place), place)
      return true
    })
  } finally {
    rmSync(copy, { recursive: true })
  }
})
