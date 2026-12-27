// The published themes, from the manifest the build writes. The gallery and the
// difference test need only these names and dist/<name>.css.
import { existsSync, readFileSync } from 'node:fs'

const manifest = new URL('../dist/manifest.json', import.meta.url)
if (!existsSync(manifest)) throw new Error('dist/manifest.json is missing. Run `npm run build` first.')

export const themeNames = JSON.parse(readFileSync(manifest, 'utf8')).themes.map((theme) => theme.name)
