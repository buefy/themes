// Build: compiles each Sass entry to dist/<name>.css, writes the type shim and
// dist/manifest.json (a machine-readable description for tools and AI agents).
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import path from 'node:path'
import * as sass from 'sass'
import { transform } from 'lightningcss'
import { checkThemePlaces } from './theme-places.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = path.join(root, 'dist')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

// Lightning CSS encodes versions as major << 16 | minor << 8.
const v = (major, minor = 0) => (major << 16) | (minor << 8)
const targets = { chrome: v(100), edge: v(100), firefox: v(100), safari: v(15, 4) }

// What the manifest says about each theme. Everything else is built from this list.
const THEMES = [
  {
    name: 'elevated',
    summary:
      "Conservative upgrade: keeps Bulma's colours and adds a four-level elevation scale, calmer motion, reduced-motion support and a visible focus ring."
  },
  {
    name: 'fluent',
    summary:
      'Calm, precise productivity-app feel: neutral two-layer surfaces, a blue accent that an app can change at runtime, system font stack, tighter radii, hairline strokes, decelerate-in motion and frosted dropdown flyouts.'
  },
  {
    name: 'glass',
    summary:
      'Frosted transient surfaces over an opaque page: dropdown flyouts, modal cards, neutral toasts and snackbars, and an opt-in frosted navbar. Soft shadows, rounder corners.'
  },
  {
    name: 'compact',
    summary: 'Dense and exact, for data: 13px text and 28px controls, 1px rules and grid lines instead of shadows, ink instead of an accent colour, a dark navbar and nearly square corners.'
  }
]
checkThemePlaces(root, THEMES.map((theme) => theme.name))

const entries = ['all', ...THEMES.map((theme) => theme.name)]

const sassOptions = {
  loadPaths: [path.join(root, 'node_modules')],
  importers: [new sass.NodePackageImporter()],
  style: 'expanded',
  // Bulma's own Sass triggers deprecation warnings we cannot fix here.
  quietDeps: true
}

await rm(dist, { recursive: true, force: true })
await mkdir(dist, { recursive: true })

const sizes = {}
for (const name of entries) {
  const result = sass.compile(path.join(root, 'src', 'entries', `_${name}.scss`), sassOptions)
  const { code } = transform({
    filename: `${name}.css`,
    code: Buffer.from(result.css),
    minify: false,
    // Without targets Lightning CSS strips vendor prefixes it thinks are
    // unnecessary, which would drop -webkit-backdrop-filter for older Safari.
    targets
  })
  await writeFile(path.join(dist, `${name}.css`), code)
  sizes[name] = { bytes: code.length, gzip: gzipSync(code).length }
}

// Empty module so side-effect imports typecheck under noUncheckedSideEffectImports.
await writeFile(path.join(dist, 'css.d.ts'), 'export {}\n')

// --- manifest ---------------------------------------------------------------

// The tokens are read from the Sass source itself, so the manifest cannot drift from what
// the kit emits. The kit knows more tokens than the published themes use; only those that
// a theme sets are public.
const tokens = []
const used = new Set((await readFile(path.join(dist, 'all.css'), 'utf8')).match(/--buefy-[\w-]+(?=\s*:)/g))
sass.compileString('@use "src/kit"; $_: capture(kit.$tokens);', {
  ...sassOptions,
  loadPaths: [root, ...sassOptions.loadPaths],
  functions: {
    'capture($map)': (args) => {
      for (const [key, value] of args[0].assertMap('map').contents) {
        const name = key.assertString().text
        if (used.has(`--buefy-${name}`)) tokens.push({ name, property: `--buefy-${name}`, description: value.assertString().text })
      }
      return sass.sassNull
    }
  }
})
if (!tokens.length) throw new Error('could not read the tokens from src/kit/_schema.scss')

const manifest = {
  name: pkg.name,
  version: pkg.version,
  requires: {
    buefy: pkg.peerDependencies.buefy,
    bulma: `${pkg.peerDependencies.bulma} (optional, not imported)`
  },
  activation: {
    standalone:
      'Import ONE theme entry (e.g. import "@buefy/themes/fluent"). It applies to the whole document immediately. Import it AFTER Buefy\'s CSS, or it has almost no effect. Do not import more than one standalone entry.',
    multiTheme: {
      import: pkg.name,
      attribute: 'data-buefy-theme',
      element: 'html',
      values: THEMES.map((t) => t.name),
      note: 'Import it after Buefy\'s CSS. Inactive until the attribute is set on <html>. Change it at runtime to switch themes; remove it to return to plain Buefy.'
    },
    lightDark:
      "Themes follow Bulma's light/dark switching: prefers-color-scheme, [data-theme=light|dark], .theme-light/.theme-dark, including nested subtrees. On <html>, data-theme=auto or system follows the system and any other name is light. The theme axis is independent of the light/dark axis."
  },
  themes: THEMES.map((theme) => ({
    ...theme,
    import: `${pkg.name}/${theme.name}`,
    importStatement: `import '${pkg.name}/${theme.name}'`,
    sass: `@use "pkg:${pkg.name}/${theme.name}";`,
    scoped: { attribute: 'data-buefy-theme', value: theme.name },
    size: sizes[theme.name]
  })),
  all: {
    import: pkg.name,
    importStatement: `import '${pkg.name}'`,
    sass: `@use "pkg:${pkg.name}";`,
    size: sizes.all
  },
  tokens,
  optIn: [
    {
      theme: 'glass',
      selector: 'navbar.is-glass',
      markup: '<nav class="navbar is-glass">',
      description:
        'Frosted navbar. Blur is on a ::before layer so the navbar does not become the containing block for fixed-position mobile dropdowns.'
    }
  ],
  accessibility: {
    contrast:
      'Text contrast of frosted surfaces is tested at WCAG AA (4.5:1) over worst-case pure black and white backdrops, in light and dark. Coloured toasts (is-success, is-link, ...) are never frosted.',
    fallbacks: 'Frosted surfaces fall back to solid without backdrop-filter, under prefers-reduced-transparency, and in forced-colors mode.',
    motion: 'prefers-reduced-motion collapses transition and animation durations.',
    forcedColors: 'In forced-colors mode, surfaces have an edge and checked, active and selected things use the system\'s selection colors.'
  },
  license: pkg.license,
  disclaimer:
    "The fluent theme is inspired by Microsoft's Fluent Design System. This project is not affiliated with or endorsed by Microsoft and ships no Microsoft fonts, icons or assets."
}

await writeFile(path.join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

console.log(`built ${entries.length} entries -> ${pathToFileURL(dist).pathname}`)
