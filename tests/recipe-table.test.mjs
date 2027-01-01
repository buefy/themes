// Tables of the kit (src/kit/recipes/_table.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { contrast, launch, shutdown } from './harness.mjs'
import { apart, computes, EACH, LOOKS, openColumn, readable } from './columns.mjs'

before(launch)
after(shutdown)

const box = (id, on) => `<label class="b-checkbox checkbox"><input type="checkbox" ${on ? 'checked' : ''}><span class="check is-primary" id="${id}">${on ? '<svg viewBox="0 0 1 1"><path fill="currentColor" d="M0 0h1v1z"></path></svg>' : ''}</span></label>`
const row = (id, kind = '', on = false) =>
  `<tr id="${id}" class="${kind}"><td class="checkbox-cell">${box(`${id}-check`, on)}</td><td data-label="Order" class="is-sticky"><a href="#x">#1</a></td><td data-label="Name">Name <strong>x</strong></td></tr>`
const BODY = `<div class="card"><div class="card-content"><div class="b-table"><div class="table-wrapper has-mobile-cards has-sticky-header"><table class="table is-striped is-hoverable">
  <thead><tr id="head"><th>${box('all')}</th><th class="is-sticky" id="head-sticky">Order</th><th id="head-last">Name</th></tr></thead>
  <tbody>${row('one')}${row('two')}${row('chosen', 'is-selected')}${row('chosen-on', 'is-selected', true)}${row('five')}</tbody>
  <tfoot><tr id="foot"><th>1</th><th>2</th><th>3</th></tr></tfoot>
</table></div></div></div></div>`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: table`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['#head-last', '#foot th', '#one td:last-child', '#one a', '#two td:last-child', '#two a', '#chosen td:last-child', '#chosen a', '#chosen strong'])
      const grid = look === 'compact'
      const line = grid ? '1px' : '0px'
      await computes(page, [
        ['.table', 'borderTopColor', grid ? /^rgb\(/ : 'rgba(0, 0, 0, 0)'],
        ['#one td:last-child', 'borderBottomWidth', '1px'],
        ['#one td:last-child', 'borderLeftWidth', line],
        ['#one td:first-child', 'borderLeftWidth', '0px'],
        ['#head-last', 'borderLeftWidth', line],
        ['#head-last', 'textTransform', grid ? 'uppercase' : 'none'],
        ['#one', 'height', { elevated: /^5[3-5]/, fluent: /^3[6-9]/, glass: /^4[3-6]/, compact: /^(28|29)/ }[look]],
        ['#chosen td:first-child', 'boxShadow', grid ? /2px 0px 0px 0px inset$/ : 'none'],
        ['#chosen td:first-child', 'borderTopLeftRadius', { elevated: '10px', glass: '14px' }[look] ?? '0px']
      ])
      const [one, two, chosen, head] = [await seen('#one'), await seen('#two'), await seen('#chosen'), await seen('#head-last')]
      assert.equal(two.fill !== one.fill, grid, 'stripes')
      assert.equal(contrast(head.fill, one.fill) > 1.05, grid, 'strip')
      assert.notEqual(chosen.fill, one.fill, 'selected')
      assert.equal(chosen.fill !== two.fill, true)

      // Whether it is checked shows in a selected row too.
      for (const id of ['one-check', 'chosen-check']) apart((await seen(`#${id}`)).edge, [(await seen(`#${id}`)).fill, (await seen(`#${id}`)).behind], id)
      const on = await seen('#chosen-on-check')
      apart(on.fill, on.behind, 'checked in a selected row', 2)
      apart(await css('#chosen-on-check svg', 'color'), on.fill, 'its mark')
      assert.equal(await css('#chosen-on-check', 'backgroundImage'), 'none')

      await page.hover('#two td:last-child')
      assert.notEqual((await seen('#two')).fill, two.fill, 'hover')
      await readable(page, ['#two td:last-child', '#two a'])
      // The table scrolls below these.
      for (const cell of ['#head-sticky', '#head-last', '#one .is-sticky', '#two .is-sticky', '#chosen .is-sticky']) assert.match(await css(cell, 'backgroundColor'), /^rgb\(/, cell)
      assert.equal((await seen('#chosen .is-sticky')).fill, (await seen('#chosen td:last-child')).fill, 'a cell that stays is selected too')
    } finally {
      await close()
    }
  })
}

test('rows are cards on a phone, with an edge and no grid', async () => {
  for (const look of LOOKS) {
    const { page, close, seen } = await openColumn(look, 'light', BODY, { viewport: { width: 390, height: 800 } })
    try {
      await computes(page, [
        ['#one', 'borderTopWidth', '1px'],
        ['#head', 'borderTopWidth', '0px'],
        ['#one td:last-child', 'borderLeftWidth', '0px'],
        ['.table', 'borderTopColor', look === 'compact' ? 'rgba(0, 0, 0, 0)' : /./]
      ])
      const { edge, behind } = await seen('#one')
      assert.notEqual(edge, behind, look)
    } finally {
      await close()
    }
  }
})

test('from right to left, lines and marker change sides', async () => {
  const { page, close } = await openColumn('compact', 'light', BODY, { dir: 'rtl' })
  try {
    await computes(page, [
      ['#one td:last-child', 'borderRightWidth', '1px'],
      ['#one td:last-child', 'borderLeftWidth', '0px'],
      ['#chosen td:first-child', 'boxShadow', /-2px 0px 0px 0px inset$/]
    ])
  } finally {
    await close()
  }
})

test('in a part with another direction, the marker is where a row of that part starts', async () => {
  const table = (id) => `<table class="table"><tbody><tr class="is-selected"><td id="${id}">x</td></tr></tbody></table>`
  const nested = `${table('rtl')}<div dir="ltr">${table('ltr')}<div dir="rtl">${table('inner')}</div></div>`
  const { page, close } = await openColumn('compact', 'light', nested, { dir: 'rtl' })
  try {
    await computes(page, [
      ['#rtl', 'boxShadow', /-2px 0px 0px 0px inset$/],
      ['#ltr', 'boxShadow', / 2px 0px 0px 0px inset$/],
      ['#inner', 'boxShadow', /-2px 0px 0px 0px inset$/]
    ])
  } finally {
    await close()
  }
})

test("an app's own colors for a table win", async () => {
  const app = '.table { --bulma-table-row-active-background-color: rgb(1, 2, 3); --bulma-table-striped-row-even-background-color: rgb(4, 5, 6) }'
  for (const look of LOOKS) {
    const { page, close } = await openColumn(look, 'light', BODY, { app })
    try {
      await computes(page, [
        ['#chosen', 'backgroundColor', 'rgb(1, 2, 3)'],
        ['#two', 'backgroundColor', 'rgb(4, 5, 6)']
      ])
    } finally {
      await close()
    }
  }
})

test('glass: the selected row is a light shade of the accent in dark mode', async () => {
  const { page, close, css } = await openColumn('glass', 'dark', '<div class="b-table"><table class="table"><tbody><tr class="is-selected" id="row"><td id="cell">x</td></tr></tbody></table></div>')
  try {
    const colors = [await css('#row', 'backgroundColor'), await css('#cell', 'backgroundColor')]
    assert.ok(colors.some((color) => /^rgba\(12\d, 11\d, 24\d, 0\.22\)$/.test(color)), colors.join(' '))
    await readable(page, ['#cell'])
  } finally {
    await close()
  }
})
