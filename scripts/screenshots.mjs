// Renders the app screens (scripts/screens.mjs) to PNG files.
//
//   npm run build && npm run docs:screenshots    the README images, in docs/images
//   npm run build && npm run screens             every theme and plain Buefy, in every
//                                                view, light and dark, desktop and
//                                                phone, in playground/dist/screens
//
// Both also write side-by-side.png, one sheet with all themes next to each other.
// Unlike the visual regression baselines, these keep readable text. They are
// documentation, not test fixtures, so they are not compared in CI.
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, shutdown, openPage, openScreen } from '../tests/harness.mjs'
import { VIEWS } from './screens.mjs'
import { themeNames } from './theme-names.mjs'

const all = process.argv.includes('--all')
const root = fileURLToPath(new URL('..', import.meta.url))
const out = path.join(root, all ? 'playground/dist/screens' : 'docs/images')
mkdirSync(out, { recursive: true })

const PLAIN = 'plain'
const LOOKS = [PLAIN, ...themeNames]
const SCHEMES = ['light', 'dark']
const VIEWPORTS = { desktop: { width: 1280, height: 900 }, phone: { width: 390, height: 844 } }

// The form is longer than a window and has no overlays, so it is shown whole,
// except in the sheet, where all pictures have the same size.
async function shoot({ look, os, view, viewport, whole = view === 'form' }) {
  const { page, errors, close } = await openScreen({ theme: look === PLAIN ? null : look, os, view, viewport: VIEWPORTS[viewport] })
  try {
    if (errors.length) throw new Error(`${look} ${view}: ${errors.join('; ')}`)
    return await page.screenshot({ fullPage: whole, animations: 'disabled' })
  } finally {
    await close()
  }
}

function save(name, png) {
  writeFileSync(path.join(out, `${name}.png`), png)
  console.log(`${name}.png  ${Math.round(png.length / 1024)} KB`)
}

// One column per theme, one row per view and scheme.
async function sheet() {
  const width = 560
  const rows = []
  for (const view of VIEWS) {
    for (const os of SCHEMES) {
      const cells = []
      for (const look of LOOKS) {
        const png = await shoot({ look, os, view, viewport: 'desktop', whole: false })
        cells.push(`<figure><figcaption>${look === PLAIN ? 'plain Buefy' : look}, ${os}</figcaption><img src="data:image/png;base64,${png.toString('base64')}"></figure>`)
      }
      rows.push(cells.join(''))
    }
  }
  const { page, close } = await openPage(
    `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:16px;width:max-content;background:#ddd;color:#222;font:600 16px sans-serif}
main{display:grid;grid-template-columns:repeat(${LOOKS.length},${width}px);gap:16px}figure{margin:0}figcaption{padding-bottom:4px}img{display:block;width:100%}</style><main>${rows.join('')}</main>`,
    { viewport: { width: LOOKS.length * (width + 16) + 16, height: 900 } }
  )
  const png = await page.screenshot({ fullPage: true })
  await close()
  return png
}

await launch()
try {
  save('side-by-side', await sheet())
  if (all) {
    for (const look of LOOKS)
      for (const view of VIEWS)
        for (const viewport of Object.keys(VIEWPORTS)) for (const os of SCHEMES) save(`${look}-${view}-${os}-${viewport}`, await shoot({ look, os, view, viewport }))
  } else {
    for (const look of themeNames) for (const os of SCHEMES) save(`${look}-${os}`, await shoot({ look, os, view: 'overview', viewport: 'desktop' }))
  }
} finally {
  await shutdown()
}
