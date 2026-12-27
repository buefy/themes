// How an app overrides a theme: with ordinary selectors. The README documents what works;
// these tests prove it for every theme, standalone and from the root entry.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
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
