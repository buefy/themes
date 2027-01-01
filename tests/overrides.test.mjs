// How an app overrides a theme: with ordinary selectors. The README documents what works;
// these tests prove it for every theme, standalone and from the root entry.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { root } from './helpers.mjs'
import { launch, shutdown, open, openPage, style, buefyCss, themeCss } from './harness.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

before(launch)
after(shutdown)

const SHADOW = '0 0 0 7px red'
const COMPUTED = 'rgb(255, 0, 0) 0px 0px 0px 7px' // Chromium puts the color first

const SCENARIOS = [
  ['light system', { os: 'light' }],
  ['dark system', { os: 'dark' }],
  ['light system, html data-theme=dark', { os: 'light', htmlAttrs: 'data-theme="dark"' }],
  ['dark system, html data-theme=light', { os: 'dark', htmlAttrs: 'data-theme="light"' }],
  ['dark system, html.theme-dark', { os: 'dark', htmlAttrs: 'class="theme-dark"' }]
]
const ENTRIES = themeNames.flatMap((name) => [
  [name, name, ''],
  [`${name} from the root entry`, 'all', `data-buefy-theme="${name}"`]
])

// The selector of today, and the one the README of 0.1.0 asked for.
const SELECTORS = [':root', 'html:root:root:root:root:root']

for (const [label, theme, attrs] of ENTRIES) {
  test(`${label}: a token set on :root wins in every mode`, async () => {
    for (const [scenario, options] of SCENARIOS) {
      for (const selector of SELECTORS) {
        const { page, close } = await open({ theme, os: options.os, htmlAttrs: `${options.htmlAttrs ?? ''} ${attrs}` })
        try {
          await page.addStyleTag({ content: `${selector} { --buefy-elevation-1: ${SHADOW}; }` })
          assert.equal(await style(page, '.box', 'boxShadow'), COMPUTED, `${selector}, ${scenario}`)
        } finally {
          await close()
        }
      }
    }
  })
}

// README, Limitations: three themes set the text size on <html>, which is what rem is made of.
for (const [label, theme, attrs] of ENTRIES) {
  test(`${label}: an app can keep 1rem at 16px`, async () => {
    const { page, close } = await open({ theme, htmlAttrs: attrs })
    try {
      const size = { elevated: '16px', fluent: '14px', glass: '15px', compact: '13px' }[label.split(' ')[0]]
      assert.equal(await style(page, 'html', 'fontSize'), size)
      await page.addStyleTag({ content: ':root { --bulma-body-size: 1em }' })
      assert.equal(await style(page, 'html', 'fontSize'), '16px')
      assert.equal(await style(page, 'body', 'fontSize'), '16px')
    } finally {
      await close()
    }
  })
}

test('a token can have a value per mode', async () => {
  const app = ':root { --buefy-elevation-1: 0 0 0 7px red } [data-theme="dark"] { --buefy-elevation-1: 0 0 0 7px blue }'
  for (const [mode, expected] of [['light', COMPUTED], ['dark', 'rgb(0, 0, 255) 0px 0px 0px 7px']]) {
    const { page, close } = await open({ theme: 'fluent', htmlAttrs: `data-theme="${mode}"` })
    try {
      await page.addStyleTag({ content: app })
      assert.equal(await style(page, '.box', 'boxShadow'), expected, mode)
    } finally {
      await close()
    }
  }
})

test("a component's variable and property win with Buefy's own selectors, after the theme", async () => {
  const { page, close } = await open({ theme: 'glass' })
  try {
    await page.addStyleTag({ content: '.box { --bulma-box-shadow: none } .modal-card { background-color: rgb(1, 2, 3) } .dropdown-content { backdrop-filter: none } :root { --bulma-radius: 3px }' })
    assert.equal(await style(page, '.box', 'boxShadow'), 'none')
    assert.equal(await style(page, '.modal-card', 'backgroundColor'), 'rgb(1, 2, 3)')
    assert.equal(await style(page, '.dropdown-content', 'backdropFilter'), 'none')
    assert.equal(await style(page, '#input', 'borderRadius'), '3px')
  } finally {
    await close()
  }
})

test('a token also wins from a stylesheet that is loaded first', async () => {
  const { page, close } = await openPage(
    `<!doctype html><html lang="en"><head><style>:root { --buefy-elevation-1: ${SHADOW} }</style><style>${buefyCss}</style><style>${themeCss('fluent')}</style></head><body><div class="box"></div></body></html>`
  )
  try {
    assert.equal(await style(page, '.box', 'boxShadow'), COMPUTED)
  } finally {
    await close()
  }
})

// The items are transparent, and dropdowns can be frosted, only while the app says nothing.
for (const theme of themeNames) {
  test(`${theme}: the colors of dropdowns and menus follow Bulma's variables`, async () => {
    const { page, close } = await openPage(`<!doctype html><html lang="en"><head><style>${buefyCss}</style><style>${themeCss(theme)}</style><style>* { transition: none !important }</style></head><body>
      <aside class="menu"><ul class="menu-list"><li><a id="menu" href="#m">Item</a></li></ul></aside>
      <div class="dropdown"><div class="dropdown-content"><a class="dropdown-item" id="item" href="#d">Item</a></div></div></body></html>`)
    try {
      const color = (selector) => style(page, selector, 'backgroundColor')
      const gray = (l) => page.evaluate((l) => ((document.body.style.color = `hsl(var(--bulma-scheme-h), var(--bulma-scheme-s), ${l})`), getComputedStyle(document.body).color), l)
      for (const id of ['#item', '#menu']) assert.equal(await color(id), 'rgba(0, 0, 0, 0)', `${id} at rest`)
      await page.addStyleTag({ content: '.dropdown { --bulma-dropdown-item-background-l: 80%; --bulma-dropdown-content-background-color: rgb(1, 2, 3) } .menu { --bulma-menu-item-background-l: 70% }' })
      assert.equal(await color('.dropdown-content'), 'rgb(1, 2, 3)')
      for (const [id, l] of [['#item', '80%'], ['#menu', '70%']]) {
        assert.equal(await color(id), await gray(l), id)
        await page.locator(id).hover()
        assert.equal(await color(id), await gray(`calc(${l} + var(--bulma-hover-background-l-delta))`), `${id} under the pointer`)
      }
    } finally {
      await close()
    }
  })
}

test('the check in the README tells whether the theme comes after Buefy', async () => {
  const code = readFileSync(path.join(root, 'README.md'), 'utf8').match(/```js\n(\/\/ true: the theme comes after Buefy[^`]+)```/)[1]
  for (const [label, theme, attrs] of ENTRIES) {
    for (const [scenario, options] of SCENARIOS) {
      for (const reducedMotion of ['no-preference', 'reduce']) {
        const { page, close } = await open({ theme, os: options.os, reducedMotion, htmlAttrs: `${options.htmlAttrs ?? ''} ${attrs}` })
        try {
          const check = () => page.evaluate((code) => (0, eval)(`{ ${code} }`), code)
          assert.equal(await check(), true, `${label}, ${scenario}, ${reducedMotion}`)
          // Buefy's CSS arrives once more, as with a lazy page.
          if (attrs) {
            await page.evaluate(() => document.documentElement.removeAttribute('data-buefy-theme'))
            assert.equal(await check(), false, `${label}, no theme chosen`)
            await page.evaluate((name) => document.documentElement.setAttribute('data-buefy-theme', name), attrs.match(/data-buefy-theme="(\w+)"/)[1])
          }
          await page.addStyleTag({ content: buefyCss })
          assert.equal(await check(), false, `${label}, ${scenario}, ${reducedMotion}, wrong order`)
        } finally {
          await close()
        }
      }
    }
  }
})
