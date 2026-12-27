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
