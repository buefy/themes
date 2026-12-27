// Fails when two themes look too alike, or a theme looks too much like plain Buefy.
//
//   npm run test:difference    judges every pair, without the list of known ones
//
// The rules are in difference.config.mjs.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { MIN_PROPERTIES, STILL_ALIKE, THUMBNAIL } from './difference.config.mjs'
import { PLAIN, compare, describe, measure } from './difference.mjs'
import { launch, shutdown } from './harness.mjs'
import { themeNames } from '../scripts/theme-names.mjs'

const STRICT = process.env.STRICT === '1'
const SCHEMES = ['light', 'dark']
const LOOKS = [PLAIN, ...themeNames]
const PAIRS = LOOKS.flatMap((a, i) => LOOKS.slice(i + 1).map((b) => [a, b]))

const measured = {}
before(async () => {
  await launch()
  for (const os of SCHEMES) for (const look of LOOKS) measured[`${look} ${os}`] = await measure(look, os)
})
after(shutdown)

for (const [a, b] of PAIRS) {
  const pair = `${a} / ${b}`
  const known = !STRICT && STILL_ALIKE.includes(pair)
  test(`difference: ${pair}${known ? ' (known to be too alike)' : ''}`, (t) => {
    const results = SCHEMES.map((os) => ({ os, ...compare(measured[`${a} ${os}`], measured[`${b} ${os}`]) }))
    const lines = results.map((r) => `${r.os}: ${describe(r)}`)
    for (const line of lines) t.diagnostic(`${pair}, ${line}`)
    const enough = results.every((r) => r.enough)
    if (known) assert.ok(!enough, `${pair} are different now: remove the pair from STILL_ALIKE in tests/difference.config.mjs`)
    else assert.ok(enough, `${pair} look too alike. Needed: ${MIN_PROPERTIES} properties, ${THUMBNAIL.minDifference}% apart and a correlation of at most ${THUMBNAIL.maxCorrelation}.\n${lines.join('\n')}`)
  })
}

test('difference: the list of known pairs names existing pairs', () => {
  const names = PAIRS.map(([a, b]) => `${a} / ${b}`)
  assert.deepEqual(STILL_ALIKE.filter((p) => !names.includes(p)), [])
})

test('difference: a look is not different from itself, and a restyled one is (guard)', async () => {
  const same = compare(measured['plain light'], measured['plain light'])
  assert.equal(same.properties.length, 0)
  assert.equal(same.difference, 0)
  const css = `
    html, body { background: #111 !important; font-size: 20px !important }
    .navbar { background: #7c2d12 !important }
    .card, .box { background: #333 !important; border: 1px solid #fff; border-radius: 0 !important; box-shadow: none !important }
    .card-header-title { text-transform: uppercase }
    .button { height: 60px; border: 0 !important; border-radius: 99px !important; background: #7c2d12 !important }
    .table, .message-body { background: #222 !important }
    .table td { padding: 1rem !important; border: 1px solid #fff !important }`
  const restyled = compare(measured['plain light'], await measure('restyled', 'light', { css }))
  assert.ok(restyled.enough, describe(restyled))
})
