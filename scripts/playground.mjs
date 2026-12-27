// Builds the playground in playground/dist from Buefy CSS + dist/<theme>.css (run
// `npm run build` first):
//   index.html       whole app screens, rendered by Buefy itself (scripts/screens.mjs)
//   components.html  one section per component (scripts/gallery.mjs)
//   sheet.html       THEME=all only: every theme and plain Buefy side by side
//   THEME=<theme>|all npm run playground   (default: elevated)
// THEME=all adds a switcher for the data-buefy-theme attribute.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { escapeHtml, galleryHtml } from './gallery.mjs'
import { screenHtml, VIEWS } from './screens.mjs'
import { themeNames } from './theme-names.mjs'

const THEMES = [...themeNames, 'all']
const name = process.env.THEME || 'elevated'
if (!THEMES.includes(name)) {
  console.error(`THEME must be one of ${THEMES.join(', ')}, not "${name}"`)
  process.exit(1)
}

const root = fileURLToPath(new URL('..', import.meta.url))
const out = path.join(root, 'playground', 'dist')
const buefy = await readFile(path.join(root, 'node_modules/buefy/dist/css/buefy.css'), 'utf8')
const theme = await readFile(path.join(root, 'dist', `${name}.css`), 'utf8')

// A button sets (or, with an empty value, removes) an attribute on <html>.
// aria-pressed always reflects the current attribute, set by the script below.
const button = (label, attribute, value) =>
  `<button class="button" type="button" data-set="${escapeHtml(attribute)}" data-value="${escapeHtml(value)}" aria-pressed="false">${escapeHtml(label)}</button>`

const controls = `<div class="buttons" role="group" aria-label="Colour scheme">
  ${button('Light', 'data-theme', 'light')}
  ${button('Dark', 'data-theme', 'dark')}
  ${button('System', 'data-theme', '')}
</div>${
  name === 'all'
    ? `
<div class="buttons" role="group" aria-label="Theme">
  ${button('No theme', 'data-buefy-theme', '')}
  ${themeNames.map((t) => button(t, 'data-buefy-theme', t)).join('\n  ')}
</div>`
    : ''
}`

const script = `<script>
(() => {
  const root = document.documentElement
  const sync = () =>
    document.querySelectorAll('[data-set]').forEach((b) => {
      const current = root.getAttribute(b.dataset.set)
      b.setAttribute('aria-pressed', String(current === (b.dataset.value || null)))
    })
  document.addEventListener('click', (event) => {
    const b = event.target.closest('[data-set]')
    if (!b) return
    if (b.dataset.value) root.setAttribute(b.dataset.set, b.dataset.value)
    else root.removeAttribute(b.dataset.set)
    sync()
  })
  sync()
})()
</script>`

// The pressed button is shown with an accent outline and bold text.
const extraCss = `.button[data-set][aria-pressed="true"]{border-color:var(--bulma-link);box-shadow:0 0 0 1px var(--bulma-link);font-weight:var(--bulma-weight-semibold)}`

const htmlAttrs = name === 'all' ? 'data-buefy-theme="fluent"' : ''
const label = name === 'all' ? 'all themes' : name
const write = (file, html) => writeFile(path.join(out, file), html)

const pages = [
  ...VIEWS.map((view) => [`index.html?view=${view}`, view]),
  ['components.html', 'components'],
  ...(name === 'all' ? [['sheet.html', 'side by side']] : [])
]
const links = `<p class="p-links">${pages.map(([href, text]) => `<a href="${href}">${escapeHtml(text)}</a>`).join(' ')}</p>`
const barCss = `.p-bar{display:flex;flex-wrap:wrap;gap:.5rem 1.5rem;align-items:center;padding:.5rem 1rem;border-bottom:1px solid var(--bulma-border)}.p-bar .buttons{margin:0}.p-links a{margin-inline-end:.75rem}`

await mkdir(out, { recursive: true })
await rm(path.join(out, 'sheet.html'), { force: true })
await write(
  'index.html',
  screenHtml({
    sheets: [buefy, theme],
    htmlAttrs,
    title: `@buefy/themes screens (${label})`,
    before: `<div class="p-bar">${links}${controls}</div>`,
    after: script,
    extraCss: `${extraCss}${barCss}:root[data-bare] .p-bar{display:none}`
  })
)
await write(
  'components.html',
  galleryHtml({ sheets: [buefy, theme], htmlAttrs, title: `@buefy/themes gallery (${label})`, before: links + controls, after: script, extraCss })
)

if (name === 'all') {
  const frame = (t, scheme, view) =>
    `<figure><figcaption>${escapeHtml(t === 'none' ? 'plain Buefy' : t)}, ${scheme}</figcaption><div><iframe loading="lazy" title="${escapeHtml(t)}, ${scheme}, ${view}" src="index.html?bare&view=${view}&theme=${escapeHtml(t)}&scheme=${scheme}"></iframe></div></figure>`
  const rows = VIEWS.flatMap((view) => ['light', 'dark'].map((scheme) => ['none', ...themeNames].map((t) => frame(t, scheme, view)).join('')))
  await write(
    'sheet.html',
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>@buefy/themes side by side</title><style>
body{margin:1rem;font:14px system-ui,sans-serif;background:#ddd;color:#222}
main{display:grid;grid-template-columns:repeat(${themeNames.length + 1},640px);gap:1rem}
figure{margin:0}figcaption{padding:.25rem 0;font-weight:600}
figure div{width:640px;height:450px;overflow:hidden}
iframe{width:1280px;height:900px;border:0;transform:scale(.5);transform-origin:0 0}
</style></head><body><h1>Side by side</h1><main>${rows.join('')}</main></body></html>
`
  )
}
console.log(`playground (${name}) -> ${path.join(out, 'index.html')}`)
