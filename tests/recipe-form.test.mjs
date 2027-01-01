// Fields, select, checkbox, radio and switch of the kit (src/kit/recipes/_form.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { contrast as contrastOf, launch, shutdown } from './harness.mjs'
import { apart, computes, CUSTOM, EACH, LOOKS, openColumn, readable, tab } from './columns.mjs'

before(launch)
after(shutdown)

const COLORS = ['primary', 'link', 'info', 'success', 'warning', 'danger']
const MARK = '<svg viewBox="0 0 1 1"><path fill="currentColor" d="M0 0h1v1z"></path></svg>'
const check = (type, id, on, kind = '', input = '') =>
  `<label class="${type === 'switch' ? 'switch is-rounded' : `b-${type} ${type}`}" id="${id}-label"><input id="${id}-input" type="${type === 'radio' ? 'radio' : 'checkbox'}" ${on ? 'checked' : ''} ${input}><span class="check ${kind}" id="${id}">${type === 'checkbox' && on ? MARK : ''}</span><span class="control-label">Label</span></label>`
const BODY = `<div class="card"><div class="card-content">
  <div class="control"><input class="input" id="input" value="text" placeholder="none"></div>
  <i id="weak" style="color: var(--bulma-text-weak)"></i><div class="control"><input class="input" id="empty" placeholder="Placeholder"></div>
  <div class="control"><textarea class="textarea" id="textarea">text</textarea></div>
  <div class="control"><span class="select" id="select-box"><select id="select"><option>One</option></select></span></div>
  <div class="taginput control"><div class="taginput-container is-focusable" id="taginput"><input class="input" value=""></div></div>
  <input class="input" id="disabled" value="text" disabled> <input class="input is-static" id="static" value="text" readonly>
  ${COLORS.map((c) => `<input class="input is-${c}" id="input-${c}" value="text"> <span class="select is-${c}"><select id="select-${c}"><option>One</option></select></span>`).join('')}
  ${['checkbox', 'radio', 'switch'].map((t) => check(t, `${t}-on`, true) + check(t, `${t}-off`, false) + COLORS.map((c) => check(t, `${t}-${c}`, true, `is-${c}`)).join('')).join('')}
  ${check('switch', 'switch-passive', false, 'is-danger-passive')}
</div></div>`
// What Buefy does from 3.6 on, in the shape of its rules: single classes with a variable.
const STRONGER = `.control, .input, .textarea { --bulma-input-border-l: 59% } .select { --bulma-input-border-l: 59% } .b-radio { --bulma-radio-border-color: hsl(0, 0%, 59%) }`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: fields`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      const height = await page.evaluate(() => document.querySelector('#input').getBoundingClientRect().height)
      assert.ok(Math.abs(height - { elevated: 44, fluent: 32, glass: 38, compact: 28 }[look]) < 1, `height ${height}`)
      await readable(page, ['#input', '#textarea', '#select', '#input-danger', '#static'])
      const placeholder = await css('#empty', 'color', '::placeholder')
      apart(placeholder, (await seen('#empty')).fill, 'placeholder', 4.5)
      assert.equal(placeholder, await css('#weak', 'color'), 'the placeholder has the weak text color')

      for (const id of ['input', 'textarea', 'select', 'taginput', ...COLORS.flatMap((c) => [`input-${c}`, `select-${c}`])]) {
        const { edge, behind, fill } = await seen(`#${id}`)
        apart(edge, [behind, fill], `edge of ${id}`)
        const sides = await page.evaluate((s) => ((c) => [c.borderTopColor === c.borderBottomColor, c.borderTopWidth, c.borderBottomWidth])(getComputedStyle(document.querySelector(s))), `#${id}`)
        // fluent: only the line at the bottom is strong, unless the field has a color.
        assert.deepEqual(sides, [look !== 'fluent' || id.includes('-'), '1px', '1px'], id)
      }
      assert.notEqual((await seen('#disabled')).edge, (await seen('#input')).edge)
      assert.equal(await css('#static', 'backgroundColor'), 'rgba(0, 0, 0, 0)')
      const arrow = await css('#select-box', 'borderBottomColor', '::after')
      apart(arrow, (await seen('#select')).fill, 'arrow')
      assert.equal(await css('#select-box', 'width', '::after'), `${{ elevated: 8, fluent: 7, glass: 7.5, compact: 6.5 }[look]}px`)
      if (look === 'glass') assert.equal(await css('#textarea', 'borderRadius'), '20px', 'no capsule for several lines')
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: focus of fields`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      for (const id of ['input', 'textarea', 'select', 'taginput']) {
        const rest = await seen(`#${id}`)
        await tab(page, id === 'taginput' ? '#taginput .input' : `#${id}`)
        const focus = await seen(`#${id}`)
        assert.notEqual(focus.edge, rest.edge, id)
        apart(focus.edge, focus.behind, `focused edge of ${id}`)
        assert.match(await css(`#${id}`, 'boxShadow'), { elevated: /0px 0px 0px 3px$/, glass: /0px 0px 0px 3px$/, fluent: /0px -1px 0px 0px inset$/, compact: /0px 0px 0px 1px inset$/ }[look], id)
      }
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: checkbox and radio`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      const size = { elevated: 22, fluent: 16, glass: 20.6, compact: 14 }[look]
      for (const type of ['checkbox', 'radio']) {
        const box = await page.evaluate((s) => document.querySelector(s).getBoundingClientRect().width, `#${type}-off`)
        assert.ok(Math.abs(box - size) < 0.6, `${type}: ${box}`)
        const off = await seen(`#${type}-off`)
        apart(off.edge, [off.behind, off.fill], `edge of the ${type}`)
        for (const id of [`${type}-on`, ...COLORS.map((c) => `${type}-${c}`)]) {
          const on = await seen(`#${id}`)
          apart(on.edge, on.behind, `edge of ${id}`)
          const mark = type === 'checkbox' ? await css(`#${id} svg`, 'color') : await css(`#${id}`, 'backgroundColor', '::before')
          apart(mark, on.fill, `mark of ${id}`)
        }
        await tab(page, `#${type}-off-input`)
        await computes(page, [
          [`#${type}-off`, 'outlineStyle', 'solid'],
          [`#${type}-off`, 'outlineWidth', look === 'elevated' ? '3px' : '2px']
        ])
        apart(await css(`#${type}-off`, 'outlineColor'), off.behind, `focus of the ${type}`)
      }
      const [mark, box] = await page.evaluate(() => ['#checkbox-on svg', '#checkbox-on'].map((s) => document.querySelector(s).getBoundingClientRect().width))
      assert.ok(mark < box * 0.72, `the mark keeps away from the edge: ${mark} of ${box}`)
      assert.equal(await css('#checkbox-on', 'borderRadius'), { elevated: '7px', fluent: '2px', glass: '7px', compact: '2px' }[look])
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: switch`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      const place = (id) =>
        page.evaluate((s) => {
          const [track, thumb] = [document.querySelector(s), getComputedStyle(document.querySelector(s), '::before')]
          const [cs, box] = [getComputedStyle(track), track.getBoundingClientRect()]
          const x = parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) + new DOMMatrix(thumb.transform).e
          return { width: box.width, height: box.height, left: x, right: box.width - x - parseFloat(thumb.width), top: parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop), thumb: parseFloat(thumb.width) }
        }, `#${id}`)
      const [off, on] = [await place('switch-off'), await place('switch-on')]
      const [width, height] = { elevated: [52, 32], fluent: [40, 20], glass: [48, 29.1], compact: [28, 16] }[look]
      assert.ok(Math.abs(off.width - width) < 0.6 && Math.abs(off.height - height) < 0.6, `${off.width}x${off.height}`)
      for (const gap of [off.left, on.right]) assert.ok(Math.abs(gap - off.top) < 0.2 && gap > 0, `the thumb has the same gap everywhere: ${JSON.stringify([off, on])}`)
      await computes(page, [
        ['#switch-on', 'borderRadius', look === 'compact' ? '2px' : '999px'],
        ['#switch-on', 'borderRadius', look === 'compact' ? '1px' : '999px', '::before']
      ])

      for (const id of ['switch-off', 'switch-on', 'switch-passive', ...COLORS.map((c) => `switch-${c}`)]) {
        const track = await seen(`#${id}`)
        const thumb = await seen(`#${id}`, '::before')
        apart(track.edge, track.behind, `edge of ${id}`)
        apart(look === 'glass' && id === 'switch-off' ? thumb.ring : thumb.fill, track.fill, `thumb of ${id}`)
      }
      assert.notEqual((await seen('#switch-off')).fill, (await seen('#switch-on')).fill)
      await tab(page, '#switch-off-input')
      apart(await css('#switch-off', 'outlineColor'), (await seen('#switch-off')).behind, 'focus')
    } finally {
      await close()
    }
  })
}

test('the thumb of a switch goes just as far to the left on a page from right to left', async () => {
  for (const look of LOOKS) {
    const x = []
    for (const dir of ['ltr', 'rtl']) {
      const { page, close, css } = await openColumn(look, 'light', BODY, { dir })
      try {
        x.push(await page.evaluate((m) => new DOMMatrix(m).e, await css('#switch-on', 'transform', '::before')))
      } finally {
        await close()
      }
    }
    assert.ok(x[0] > 5 && Math.abs(x[0] + x[1]) < 0.1, `${look}: ${x}`)
  }
})

test('in a part with another direction, the thumb of a switch goes the way of that part', async () => {
  const on = (id) => `<label class="switch is-rounded"><input type="checkbox" checked><span class="check" id="${id}"></span></label>`
  const nested = `${on('rtl')}<div dir="ltr">${on('ltr')}<div dir="rtl">${on('inner')}</div></div>`
  for (const look of LOOKS) {
    const { page, close, css } = await openColumn(look, 'light', nested, { dir: 'rtl' })
    try {
      const x = []
      for (const id of ['rtl', 'ltr', 'inner']) x.push(await page.evaluate((m) => new DOMMatrix(m).e, await css(`#${id}`, 'transform', '::before')))
      assert.ok(x[1] > 5 && Math.abs(x[0] + x[1]) < 0.1 && x[2] === x[0], `${look}: ${x}`)
    } finally {
      await close()
    }
  }
})

test('a field with a color of the app has it on all sides', async () => {
  const fields = ['brand', 'pale'].map((c) => `<input class="input is-${c}" id="input-${c}" value="x"><textarea class="textarea is-${c}" id="textarea-${c}">x</textarea><span class="select is-${c}"><select id="select-${c}"><option>x</option></select></span>`).join('')
  for (const [look, mode] of EACH) {
    const { page, close } = await openColumn(look, mode, fields, { before: CUSTOM })
    try {
      const sides = (id) => [`#${id}`, id.endsWith('brand') ? 'rgb(122, 31, 122)' : 'rgb(251, 251, 182)']
      await computes(page, ['input', 'textarea', 'select'].flatMap((f) => ['brand', 'pale'].map((c) => sides(`${f}-${c}`))).flatMap(([id, color]) => [[id, 'borderTopColor', color], [id, 'borderBottomColor', color]]))
    } finally {
      await close()
    }
  }
})

test('the second focus ring is on a switch too', async () => {
  for (const look of ['fluent', 'glass']) {
    const { page, close, css } = await openColumn(look, 'light', BODY)
    try {
      await tab(page, '#switch-off-input')
      assert.match(await css('#switch-off', 'boxShadow'), /rgb.* 0px 0px 0px [12]px$/, look)
    } finally {
      await close()
    }
  }
})

test("the look wins over Buefy's stronger borders, and an app over the look", async () => {
  for (const look of LOOKS) {
    const edges = async (options) => {
      const { close, css } = await openColumn(look, 'light', BODY, options)
      try {
        return [await css('#input', 'borderBottomColor'), await css('#input', 'borderTopColor'), await css('#select', 'borderBottomColor'), await css('#radio-off', 'borderBottomColor')]
      } finally {
        await close()
      }
    }
    assert.deepEqual(await edges({ before: STRONGER }), await edges({}), look)
    const app = '.input, .select { --bulma-input-border-l: 0% } .b-radio { --bulma-radio-border-color: black }'
    const black = 'rgb(0, 0, 0)'
    const own = await edges({ app })
    assert.deepEqual(own, [black, black, black, black], look)
  }
})

test('compact: small labels, close fields, thin progress bars, and targets of 24px', async () => {
  const body = `<div class="field"><label class="label" id="label">x</label><div class="control"><input class="input" id="input"></div></div><div class="field" id="last"><button class="button" id="button">x</button></div><progress class="progress is-small" value="1" max="2" id="progress"></progress>`
  const { page, close, css } = await openColumn('compact', 'light', body)
  try {
    const rem = parseFloat(await css('html', 'fontSize'))
    const near = async (selector, prop, wanted) => assert.ok(Math.abs(parseFloat(await css(selector, prop)) - wanted) < 0.1, `${selector} ${prop}: ${await css(selector, prop)}, not ${wanted}`)
    await near('#label', 'fontSize', rem * 0.923)
    await near('#label', 'marginBottom', rem * 0.923 * 0.23)
    await near('.field', 'marginBottom', rem * 0.55)
    await near('#progress', 'height', rem * 0.46)
    for (const id of ['#input', '#button']) assert.ok(parseFloat(await css(id, 'height')) >= 24, id)
  } finally {
    await close()
  }
})

test('a disabled field can be seen on the page and on a card', async () => {
  const fields = (id) => `<input class="input" id="input-${id}" disabled value="x"><textarea class="textarea" id="textarea-${id}" disabled>x</textarea><span class="select"><select id="select-${id}" disabled><option>x</option></select></span>`
  for (const [look, mode] of EACH) {
    const { close, seen } = await openColumn(look, mode, `${fields('page')}<div class="card"><div class="card-content">${fields('card')}</div></div>`)
    try {
      for (const id of ['page', 'card'].flatMap((place) => ['input', 'textarea', 'select'].map((field) => `#${field}-${place}`))) {
        const { fill, edge, behind } = await seen(id)
        assert.ok(Math.max(contrastOf(fill, behind), contrastOf(edge, behind)) >= 1.04, `${look}, ${mode}, ${id}: fill ${fill}, edge ${edge}, on ${behind}`)
      }
    } finally {
      await close()
    }
  }
})
