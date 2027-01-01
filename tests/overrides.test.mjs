// How an app overrides a theme token. The README documents the selector that
// works; this test proves it, and records which simpler selectors do NOT work
// (so the README's advice cannot quietly become wrong).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { launch, shutdown, open, style } from './harness.mjs'

before(launch)
after(shutdown)

const MARK = 'rgb(255, 0, 0) 0px 0px 0px 7px' // computed form of the override below (Chromium puts the colour first)
const OVERRIDE = '0 0 0 7px red'

// Scenarios in which a token override must still apply.
const SCENARIOS = [
  ['light OS', { os: 'light' }],
  ['dark OS (system preference)', { os: 'dark' }],
  ['light OS, html data-theme=dark', { os: 'light', htmlAttrs: 'data-theme="dark"' }],
  ['dark OS, html data-theme=light', { os: 'dark', htmlAttrs: 'data-theme="light"' }],
  ['dark OS, html.theme-dark', { os: 'dark', htmlAttrs: 'class="theme-dark"' }],
  ['light OS, html.theme-dark', { os: 'light', htmlAttrs: 'class="theme-dark"' }],
  ['dark OS, html.theme-light', { os: 'dark', htmlAttrs: 'class="theme-light"' }]
]

async function elevation1(selector, options, theme = 'fluent') {
  const { page, close } = await open({ theme, ...options })
  try {
    // Appended last, like an app stylesheet loaded after the theme.
    await page.addStyleTag({ content: `${selector} { --buefy-elevation-1: ${OVERRIDE}; }` })
    return await style(page, '#probe-1', 'boxShadow')
  } finally {
    await close()
  }
}

for (const theme of ['elevated', 'fluent', 'glass']) {
  for (const [label, options] of SCENARIOS) {
    test(`override: html:root:root:root:root:root wins (${theme}, ${label})`, async () => {
      assert.equal(await elevation1('html:root:root:root:root:root', options, theme), MARK)
    })
  }
}

test('override works for the root entry too (data-buefy-theme)', async () => {
  for (const [label, base] of SCENARIOS) {
    const { page, close } = await open({
      theme: 'all',
      ...base,
      htmlAttrs: `${base.htmlAttrs ?? ''} data-buefy-theme="fluent"`.trim()
    })
    try {
      await page.addStyleTag({ content: `html:root:root:root:root:root { --buefy-elevation-1: ${OVERRIDE}; }` })
      assert.equal(await style(page, '#probe-1', 'boxShadow'), MARK, label)
    } finally {
      await close()
    }
  }
})

test('a plain :root rule does NOT override (the README says to use the longer selector)', async () => {
  assert.notEqual(await elevation1(':root', { os: 'light' }), MARK)
})

test('a :root:root rule works in light but loses to the dark scheme, so it is not recommended', async () => {
  assert.equal(await elevation1(':root:root', { os: 'light' }), MARK)
  assert.notEqual(await elevation1(':root:root', { os: 'dark' }), MARK)
})

// The README's example for the accent, fonts and corners, which no token covers.
const BULMA_OVERRIDE = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  .split('### Accent, fonts and corners')[1]
  .match(/```css\n([\s\S]*?)```/)[1]

const ACCENT_PARTS = ['primary', 'link'].map((color) => `
  <button class="button is-${color}">filled</button>
  <button class="button is-${color} is-outlined">outlined</button>
  <span class="tag is-${color} is-light">tag</span>
  <article class="message is-${color}"><div class="message-body">message</div></article>
  <p class="has-text-${color}">text</p>`).join('') + '<a href="#z">link</a><div class="box">box</div>'

// Contrast of each part against the nearest opaque background, and the looks that changed.
const measure = (page) => page.evaluate((html) => {
  document.body.innerHTML = html
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgba = (color) => {
    ctx.clearRect(0, 0, 1, 1)
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 1, 1)
    return [...ctx.getImageData(0, 0, 1, 1).data]
  }
  const background = (el) => {
    for (; el; el = el.parentElement) {
      const color = rgba(getComputedStyle(el).backgroundColor)
      if (color[3] === 255) return color
    }
    return [255, 255, 255, 255]
  }
  const luminance = (color) => {
    const [r, g, b] = color.slice(0, 3).map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = [...document.querySelectorAll('.button, .tag, .message-body, p, a')].map((el) => {
    const [hi, lo] = [luminance(rgba(getComputedStyle(el).color)), luminance(background(el))].sort((a, b) => b - a)
    return { part: `${el.textContent} (${el.className || el.parentElement.className})`, ratio: (hi + 0.05) / (lo + 0.05) }
  })
  const button = getComputedStyle(document.querySelector('.button'))
  const [r, g, b] = rgba(button.backgroundColor)
  return {
    contrast,
    purple: b > r && r > g,
    buttonRadius: button.borderTopLeftRadius,
    boxRadius: getComputedStyle(document.querySelector('.box')).borderTopLeftRadius,
    font: getComputedStyle(document.body).fontFamily
  }
}, ACCENT_PARTS)

for (const theme of ['elevated', 'fluent', 'glass']) {
  for (const root of [false, true]) {
    test(`README example changes accent, font and corners, readable (${theme}${root ? ', root entry' : ''})`, async () => {
      for (const [label, base] of SCENARIOS) {
        const htmlAttrs = `${base.htmlAttrs ?? ''} ${root ? `data-buefy-theme="${theme}"` : ''}`.trim()
        const { page, close } = await open({ ...base, theme: root ? 'all' : theme, htmlAttrs })
        try {
          await page.addStyleTag({ content: `* { transition: none !important } ${BULMA_OVERRIDE}` })
          const { contrast, ...look } = await measure(page)
          assert.deepEqual({ ...look, font: look.font.split(',')[0] }, { purple: true, buttonRadius: '12px', boxRadius: '16px', font: 'Georgia' }, label)
          assert.equal(contrast.length, 11, label)
          assert.deepEqual(contrast.filter(({ ratio }) => ratio < 4.5), [], label)
        } finally {
          await close()
        }
      }
    })
  }
}

test('a plain :root rule does NOT change the accent or corners of fluent, or the corners of glass', async () => {
  const plain = BULMA_OVERRIDE.replace('html:root:root:root:root:root', ':root')
  for (const [theme, property] of [['fluent', 'backgroundColor'], ['fluent', 'borderTopLeftRadius'], ['glass', 'borderTopLeftRadius']]) {
    const { page, close } = await open({ theme, os: 'light' })
    try {
      const before = await style(page, '#btn-primary', property)
      await page.addStyleTag({ content: `* { transition: none !important } ${plain}` })
      assert.equal(await style(page, '#btn-primary', property), before, `${theme} ${property}`)
    } finally {
      await close()
    }
  }
})
