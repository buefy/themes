// For the tests of the recipes: the four looks of tests/fixtures/_columns.scss in a
// browser, and what a person sees of an element there.
import assert from 'node:assert/strict'
import postcss from 'postcss'
import { compileSass } from './helpers.mjs'
import { buefyCss, contrast, openPage } from './harness.mjs'

export const LOOKS = ['elevated', 'fluent', 'glass', 'compact']
export const MODES = ['light', 'dark']
export const EACH = LOOKS.flatMap((look) => MODES.map((mode) => [look, mode]))

const cache = {}
// `change`: Sass that returns a changed look, for example map.set($look, controls, tabs, line)
export const columnCss = (look, change = '$look') =>
  (cache[look + change] ??= compileSass(
    `@use "sass:map"; @use "src/kit"; @use "tests/fixtures/columns"; $look: columns.$${look}; @include kit.theme(${change});`
  ))

// before: CSS between Buefy and the look. app: CSS after it.
export async function openColumn(look, mode, body, { before = '', app = '', change, dir = 'ltr', ...options } = {}) {
  const sheets = [buefyCss, before, look ? columnCss(look, change) : '', app, '*, ::before, ::after { transition: none !important; animation: none !important }']
  const { page, close } = await openPage(
    `<!doctype html><html lang="en" dir="${dir}" data-theme="${mode}"><head>${sheets.map((s) => `<style>${s}</style>`).join('')}</head><body>${body}</body></html>`,
    options
  )
  return { page, close, seen: (selector, pseudo) => seen(page, selector, pseudo), css: (selector, prop, pseudo) => css(page, selector, prop, pseudo) }
}

const css = (page, selector, prop, pseudo) =>
  page.evaluate(
    ([s, p, ps]) => {
      const el = document.querySelector(s)
      if (!el) throw new Error(`nothing matches ${s}`)
      return getComputedStyle(el, ps)[p]
    },
    [selector, prop, pseudo ?? null]
  )

// Colors as they arrive at the eye: translucent ones are laid over what is behind them.
//   text, fill   color and background of the element (or of its pseudo-element)
//   behind       what is around it
//   edge         its border (the bottom one), or behind if it has none
//   ring         the first shadow
export const seen = (page, selector, pseudo) =>
  page.evaluate(
    ([s, ps]) => {
      const parse = (value) => {
        // Buefy 3.6 mixes some borders in oklab: a canvas turns those into rgb.
        const modern = value.match(/okl(ab|ch)\([^)]+\)/)
        if (modern) {
          const context = new OffscreenCanvas(1, 1).getContext('2d')
          context.fillStyle = modern[0]
          context.fillRect(0, 0, 1, 1)
          const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
          return [r, g, b, a / 255]
        }
        const m = value.match(/(rgba?|color)\((?:srgb )?([^)]+)\)/)
        if (!m) return [0, 0, 0, 0]
        const n = m[2].split(/[ ,/]+/).map(Number)
        return [...n.slice(0, 3).map((c) => (m[1] === 'color' ? c * 255 : c)), n[3] ?? 1]
      }
      const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]))
      const el = document.querySelector(s)
      if (!el) throw new Error(`nothing matches ${s}`)
      const layers = []
      for (let e = ps ? el : el.parentElement; e; e = e.parentElement) {
        // The layer that a floating bar draws behind its content.
        const layer = getComputedStyle(e, '::before')
        if (layer.content !== 'none' && layer.display !== 'none' && layer.zIndex === '-1') layers.unshift(parse(layer.backgroundColor))
        layers.unshift(parse(getComputedStyle(e).backgroundColor))
      }
      const cs = getComputedStyle(el, ps ?? null)
      const behind = layers.reduce((under, top) => over(top, under), [255, 255, 255])
      // Plain colors that are written as gradients count, real gradients do not.
      const flat = [...cs.backgroundImage.matchAll(/linear-gradient\((rgba?\([^)]*\)), \1\)/g)].map((m) => parse(m[1])).reverse()
      const fill = [parse(cs.backgroundColor), ...flat].reduce((under, top) => over(top, under), behind)
      const rgb = (c) => `rgb(${c.map((n) => Math.round(n * 100) / 100).join(', ')})`
      return {
        text: rgb(over(parse(cs.color), fill)),
        fill: rgb(fill),
        behind: rgb(behind),
        edge: rgb(cs.borderBottomWidth === '0px' ? behind : over(parse(cs.borderBottomColor), fill)),
        ring: rgb(cs.boxShadow === 'none' ? behind : over(parse(cs.boxShadow), behind)),
        shadow: cs.boxShadow
      }
    },
    [selector, pseudo]
  )

// Every element of $selectors has readable text.
export async function readable(page, selectors, least = 4.5) {
  const bad = []
  for (const selector of selectors) {
    const { text, fill } = await seen(page, selector)
    const ratio = contrast(text, fill)
    if (ratio < least) bad.push(`${selector}: ${ratio.toFixed(2)} (${text} on ${fill})`)
  }
  assert.deepEqual(bad, [])
}

// The first color can be told from the others.
export function apart(color, others, label = '', least = 3) {
  for (const other of [others].flat()) {
    const ratio = contrast(color, other)
    assert.ok(ratio >= least, `${label}: ${ratio.toFixed(2)} (${color} next to ${other})`)
  }
}

// CSS of colors that an app adds with Bulma's $custom-colors: a copy of every rule that
// Buefy has for is-primary. is-brand is dark and is-pale is light.
export const CUSTOM = Object.entries({ brand: ['300deg', '60%', '30%', '100%'], pale: ['60deg', '90%', '85%', '0%'] })
  .map(([name, [h, s, l, invert]]) => {
    const copy = postcss.root()
    postcss.parse(buefyCss).walkRules(/\.is-primary/, (rule) => {
      if (rule.parent.type === 'root') copy.append(rule.clone({ selectors: rule.selectors.filter((selector) => selector.includes('.is-primary')) }))
    })
    const v = `--bulma-${name}`
    return `:root { ${v}-h: ${h}; ${v}-s: ${s}; ${v}-l: ${l}; ${v}-invert-l: ${invert}; ${v}: hsl(${h} ${s} ${l}); ${v}-invert: hsl(${h} ${s} ${invert}) }\n${copy.toString().replaceAll('is-primary', `is-${name}`).replaceAll('--bulma-primary', v)}`
  })
  .join('\n')

// What the browser computes for a table of [selector, property, value, pseudo].
export async function computes(page, rows) {
  const wrong = []
  for (const [selector, prop, wanted, pseudo] of rows) {
    const value = await css(page, selector, prop, pseudo)
    if (wanted instanceof RegExp ? !wanted.test(value) : value !== wanted) wrong.push(`${selector}${pseudo ?? ''} ${prop}: ${value}, not ${wanted}`)
  }
  assert.deepEqual(wrong, [])
}

export const tab = async (page, selector) => {
  await page.evaluate((s) => (document.activeElement?.blur(), document.querySelector(s).focus({ focusVisible: true })), selector)
}
