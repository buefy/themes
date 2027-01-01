// Light and dark: every way to choose a mode gives the values of that mode, on <html>
// and in a part of the page, for each published theme, standalone and from the root entry.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, openPage, buefyCss, shutdown, themeCss } from './harness.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

before(launch)
after(shutdown)

// Attributes on <html>, attributes on the part, and the mode of each: per system setting.
const CASES = [
  ['light', '', '', 'light', 'light'],
  ['dark', '', '', 'dark', 'dark'],
  ['light', 'data-theme="dark"', '', 'dark', 'dark'],
  ['dark', 'data-theme="light"', '', 'light', 'light'],
  ['light', 'class="theme-dark"', '', 'dark', 'dark'],
  ['dark', 'class="theme-light"', '', 'light', 'light'],
  ['light', '', 'data-theme="dark"', 'light', 'dark'],
  ['dark', '', 'data-theme="light"', 'dark', 'light'],
  ['light', '', 'class="theme-dark"', 'light', 'dark'],
  ['dark', '', 'class="theme-light"', 'dark', 'light'],
  ['light', 'data-theme="dark"', 'data-theme="light"', 'dark', 'light']
]

// One token of the theme, one variable of Bulma that every mode has, and what they do.
const read = (page) =>
  page.evaluate(() =>
    [document.documentElement, document.getElementById('part')].map((el) => {
      const box = el.querySelector(':scope > .box, :scope > body > .box')
      return [getComputedStyle(el).getPropertyValue('--buefy-focus-ring-color').replace(/\s+/g, ' '), getComputedStyle(box).boxShadow, getComputedStyle(box).backgroundColor, getComputedStyle(box).color].join(' | ')
    })
  )

for (const [entry, css, host] of [...themeNames.map((name) => [name, themeCss(name), '']), ...themeNames.map((name) => [`${name} from the root entry`, themeCss('all'), `data-buefy-theme="${name}"`])]) {
  test(`${entry}: light and dark, chosen by the system, an attribute or a class`, async () => {
    const look = async ([os, html, part]) => {
      const { page, close } = await openPage(
        `<!doctype html><html lang="en" ${host} ${html}><head><style>${buefyCss}</style><style>${css}</style></head><body><div class="box"></div><div id="part" ${part}><div class="box"></div></div></body></html>`,
        { os }
      )
      try {
        return await read(page)
      } finally {
        await close()
      }
    }
    const modes = { light: (await look(CASES[0]))[0], dark: (await look(CASES[1]))[0] }
    assert.notEqual(modes.light, modes.dark)
    for (const c of CASES) {
      const name = c.slice(0, 3).join(', ')
      let [page, part] = await look(c)
      let expected = modes[c[4]]
      if (c[2] && entry.startsWith('glass')) {
        // The page would show through a box in a part with a mode of its own, so it is solid
        // there (tests/on-color.test.mjs).
        const fill = /\| (rgba?\([^)]*\)) \|(?= [^|]*$)/
        assert.match(part.match(fill)[1], /^rgb\(/, name)
        ;[part, expected] = [part.replace(fill, '|'), expected.replace(fill, '|')]
      }
      assert.deepEqual([page, part], [modes[c[3]], expected], name)
    }
  })
}
