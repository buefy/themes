// The accent is worked out in the browser (src/kit/_accent.scss), so an app can set any
// color while it runs. These tests set 672 of them and measure what Buefy draws.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import postcss from 'postcss'
import { compileSass } from './helpers.mjs'
import { buefyCss, contrast, launch, openPage, shutdown, style } from './harness.mjs'

before(launch)
after(shutdown)

const fixture = (settings = '') => compileSass(`@use "tests/fixtures/accent"${settings && ` with (${settings})`};`)

const openAccent = (css, mode) =>
  openPage(`<!doctype html><html lang="en" data-theme="${mode}"><head><style>${buefyCss}</style><style>${css}</style>
    <style>* { transition: none !important }</style></head>
    <body><button class="button is-primary" id="fill">Save</button> <a href="#x" id="link">link</a>
    <button class="button is-primary is-light" id="light">Save</button> <button class="button is-link is-dark" id="dark">Save</button>
    <i id="rgb" style="color: rgb(var(--bulma-primary-rgb))"></i></body></html>`)

// Text on the fill, and the link on the page, for every accent of the grid.
const measure = (page) =>
  page.evaluate(() => {
    const css = (id, prop) => getComputedStyle(document.getElementById(id))[prop]
    const root = document.documentElement
    const rows = []
    for (let h = 0; h < 360; h += 15)
      for (const s of [0, 30, 60, 100])
        for (const l of [10, 25, 40, 50, 60, 75, 90]) {
          for (const [name, value] of Object.entries({ h, s, l })) root.style.setProperty(`--buefy-accent-${name}`, value)
          rows.push({ accent: `${h} ${s} ${l}`, text: css('fill', 'color'), fill: css('fill', 'backgroundColor'), link: css('link', 'color'), page: getComputedStyle(root).backgroundColor, light: [css('light', 'color'), css('light', 'backgroundColor')], dark: [css('dark', 'color'), css('dark', 'backgroundColor')], rgb: css('rgb', 'color') })
        }
    return rows
  })

for (const mode of ['light', 'dark']) {
  for (const [label, settings] of [['', ''], [', with ink and text bounds', '$ink: 6%, $text-light: 35%, $text-dark: 70%']]) {
    test(`672 accents set at run time are readable (${mode}${label})`, async () => {
      const { page, close } = await openAccent(fixture(settings), mode)
      try {
        const rows = await measure(page)
        assert.equal(rows.length, 672)
        assert.ok(new Set(rows.map((r) => r.fill)).size > 500, 'the accent must reach the button')
        const lowest = { fill: 99, link: 99, light: 99, dark: 99 }
        const failures = []
        for (const row of rows) {
          const ratios = { fill: contrast(row.text, row.fill), link: contrast(row.link, row.page), light: contrast(...row.light), dark: contrast(...row.dark) }
          const [a, b] = [row.rgb, row.fill].map((c) => c.match(/[\d.]+/g).map(Number))
          if (a.some((v, i) => Math.abs(v - b[i]) > 1)) failures.push(`--bulma-primary-rgb of ${row.accent}: ${row.rgb}, not ${row.fill}`)
          for (const [what, ratio] of Object.entries(ratios)) {
            lowest[what] = Math.min(lowest[what], ratio)
            // The shades belong to the accent of the look. Text on is-dark can fall to 4:1 when
            // an app sets a far darker hue while it runs.
            if (ratio < (what === 'dark' ? 4 : 4.5)) failures.push(`${what} of ${row.accent}: ${ratio.toFixed(2)}`)
          }
        }
        console.log(`# ${mode}${label}: text on fill at least ${lowest.fill.toFixed(2)}:1, link at least ${lowest.link.toFixed(2)}:1, is-light ${lowest.light.toFixed(2)}:1, is-dark ${lowest.dark.toFixed(2)}:1`)
        assert.deepEqual(failures, [])
      } finally {
        await close()
      }
    })
  }
}

// Text on a fill changes from white to dark at one luminance. Just beside it, a formula
// that is not a clean step gives gray text: #d27 had 1.09:1. All colors like #abc and a
// fine grid, as far as they are close to that point or to the one where $ink takes over.
for (const mode of ['light', 'dark']) {
  for (const old of [false, true]) {
    test(`text on a fill is never in between white and dark (${mode}${old ? ', browser without pow()' : ''})`, async () => {
      const tree = postcss.parse(fixture('$ink: 6%'))
      if (old) tree.walkAtRules('supports', (rule) => rule.remove())
      const { page, close } = await openAccent(tree.toString(), mode)
      try {
        const rows = await page.evaluate(() => {
          const root = document.documentElement
          const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
          const rgb = (h, s, l) => [0, 8, 4].map((n) => l / 100 - (s / 100) * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(((n + h / 30) % 12) - 3, 9 - ((n + h / 30) % 12), 1)))
          const y = (hsl) => rgb(...hsl).reduce((sum, v, i) => sum + linear(v) * [0.2126, 0.7152, 0.0722][i], 0)
          const near = (hsl, width) => [0.179, 0.2372].some((limit) => Math.abs(y(hsl) - limit) < width)
          const accents = []
          for (let n = 0; n < 4096; n++) {
            const [r, g, b] = [n >> 8, (n >> 4) & 15, n & 15].map((v) => v / 15)
            const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)]
            const [d, l] = [max - min, (max + min) / 2]
            const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
            accents.push({ name: `#${n.toString(16).padStart(3, '0')}`, hsl: [h * 60, d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0, l * 100].map((v) => Math.round(v * 10) / 10), width: 0.02 })
          }
          for (let h = 0; h < 360; h += 10) for (const s of [0, 40, 75, 100]) for (let l = 15; l < 85; l += 0.05) accents.push({ name: `${h} ${s} ${l.toFixed(2)}`, hsl: [h, s, +l.toFixed(2)], width: 0.0005 })
          const button = getComputedStyle(document.getElementById('fill'))
          return accents.filter((a) => near(a.hsl, a.width)).map(({ name, hsl }) => {
            hsl.forEach((v, i) => root.style.setProperty(`--buefy-accent-${'hsl'[i]}`, v))
            return { name, text: button.color, fill: button.backgroundColor }
          })
        })
        for (const known of ['#d27', '#d32', '#b2e']) assert.ok(rows.some((r) => r.name === known), known)
        assert.ok(rows.length > 500, `${rows.length} accents`)
        const failures = rows.filter((r) => contrast(r.text, r.fill) < 4.5).map((r) => `${r.name}: ${r.text} on ${r.fill}, ${contrast(r.text, r.fill).toFixed(2)}:1`)
        console.log(`# ${rows.length} accents, lowest ${Math.min(...rows.map((r) => contrast(r.text, r.fill))).toFixed(2)}:1`)
        assert.deepEqual(failures, [])
      } finally {
        await close()
      }
    })
  }
}

test('the values from Sass and from the browser are the same for the accent of the look', async () => {
  for (const settings of ['', '$ink: 6%, $text-light: 35%, $text-dark: 70%']) {
    const css = fixture(settings)
    const old = postcss.parse(css)
    let removed = 0
    old.walkAtRules('supports', (rule) => (removed++, rule.remove()))
    assert.equal(removed, 2)
    for (const mode of ['light', 'dark']) {
      const seen = []
      for (const sheet of [css, old.toString()]) {
        const { page, close } = await openAccent(sheet, mode)
        seen.push([await style(page, '#fill', 'color'), await style(page, '#fill', 'backgroundColor'), await style(page, '#link', 'color')])
        await close()
      }
      assert.deepEqual(seen[0], seen[1], `${mode} ${settings}`)
    }
  }
})

test('the bounds hold for the accent of the look: 35% in light mode, 70% in dark mode', async () => {
  const css = fixture('$text-light: 35%, $text-dark: 70%')
  for (const [mode, expected] of [['light', 'hsl(209, 85%, 35%)'], ['dark', 'hsl(209, 90%, 70%)']]) {
    const { page, close } = await openAccent(css, mode)
    try {
      const color = await page.evaluate((c) => {
        const el = document.createElement('i')
        el.style.color = c
        document.body.append(el)
        return getComputedStyle(el).color
      }, expected)
      assert.equal(await style(page, '#link', 'color'), color)
    } finally {
      await close()
    }
  }
})

test('an app can set the two results itself', async () => {
  const { page, close } = await openAccent(fixture(), 'light')
  try {
    await page.addStyleTag({ content: ':root { --buefy-accent-on-l: 90%; --buefy-accent-text-l: 20%; }' })
    assert.equal(await style(page, '#fill', 'color'), await page.evaluate(() => ((document.body.style.color = 'hsl(209, 85%, 90%)'), getComputedStyle(document.body).color)))
    assert.equal(await style(page, '#link', 'color'), await page.evaluate(() => ((document.body.style.color = 'hsl(209, 85%, 20%)'), getComputedStyle(document.body).color)))
  } finally {
    await close()
  }
})
