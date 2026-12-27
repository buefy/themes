// A theme is listed in several places. The build stops when one of them is missing, so a
// new theme cannot be left out of the manifest or the root entry unnoticed.
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

// root: the folder of the package. described: names with a summary for the manifest.
export function checkThemePlaces(root, described) {
  const read = (file) => readFileSync(path.join(root, file), 'utf8')
  const scss = (dir) => readdirSync(path.join(root, dir)).filter((f) => /^_[\w-]+\.scss$/.test(f)).map((f) => f.slice(1, -5))
  const places = {
    'src/looks/_NAME.scss (its values)': scss('src/looks'),
    'src/entries/_NAME.scss (its entry)': scss('src/entries').filter((name) => name !== 'all'),
    'src/entries/_all.scss (the root entry)': [...read('src/entries/_all.scss').matchAll(/^\s*"([\w-]+)":/gm)].map((m) => m[1]),
    'THEMES in scripts/build.mjs (its summary)': described,
    '"exports" in package.json': Object.keys(JSON.parse(read('package.json')).exports).filter((k) => /^\.\/[\w-]+$/.test(k) && k !== './manifest').map((k) => k.slice(2)),
    'size-budget.json': Object.keys(JSON.parse(read('size-budget.json'))).filter((name) => !['_comment', 'all'].includes(name))
  }
  const missing = []
  for (const name of new Set(Object.values(places).flat())) {
    for (const [place, names] of Object.entries(places)) if (!names.includes(name)) missing.push(`theme "${name}" is missing in ${place}`)
  }
  if (missing.length) throw new Error(`${missing.join('\n')}\nSee "Adding a theme" in .github/CONTRIBUTING.md.`)
}
