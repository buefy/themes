// Text in states that are easy to forget: the days of a range, the numbers and icons of
// steps, and text on the strongest colors of the wash of glass.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { launch, shutdown } from './harness.mjs'
import { apart, computes, CUSTOM, EACH, MODES, openColumn, readable } from './columns.mjs'

before(launch)
after(shutdown)

const COLORS = ['primary', 'link', 'info', 'success', 'warning', 'danger']

// --- a range of days --------------------------------------------------------------

const DAYS = {
  day: 'is-selectable',
  today: 'is-selectable is-today',
  other: 'is-selectable is-nearby',
  first: 'is-selectable is-selected is-first-selected',
  within: 'is-selectable is-selected is-within-selected',
  'within-today': 'is-selectable is-selected is-within-selected is-today',
  'within-other': 'is-selectable is-selected is-within-selected is-nearby',
  last: 'is-selectable is-selected is-last-selected',
  only: 'is-selectable is-selected',
  'first-hovered': 'is-selectable is-within-hovered-range is-first-hovered',
  'within-hovered': 'is-selectable is-within-hovered-range is-within-hovered',
  'last-hovered': 'is-selectable is-within-hovered-range is-last-hovered'
}
const CALENDAR = `<div class="datepicker control"><div class="dropdown is-active is-inline"><div class="dropdown-menu"><div class="dropdown-content"><div class="dropdown-item"><section class="datepicker-table"><div class="datepicker-body"><div class="datepicker-row">
  ${Object.entries(DAYS).map(([id, kind]) => `<a class="datepicker-cell ${kind}" id="${id}" href="#d"><span>1</span></a>`).join('')}</div></div></section></div></div></div></div></div>`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: every day of a range is readable`, async () => {
    const { page, close, seen } = await openColumn(look, mode, CALENDAR)
    try {
      const all = Object.keys(DAYS).map((id) => `#${id}`)
      await readable(page, all)
      for (const id of ['#day', '#within', '#first']) {
        await page.hover(id)
        await readable(page, all)
      }
      await page.mouse.move(0, 0)
      const [day, within, first] = [await seen('#day'), await seen('#within'), await seen('#first')]
      assert.notEqual(within.fill, day.fill, 'the range shows')
      apart(first.fill, day.fill, 'its first day')
    } finally {
      await close()
    }
  })
}

const ROW = `<div class="card"><div class="b-table"><table class="table is-hoverable"><tbody><tr><td id="row"><a href="#x" id="row-link">x</a></td></tr></tbody></table></div></div>`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: a link in a table row under the pointer is readable`, async () => {
    const { page, close } = await openColumn(look, mode, ROW)
    try {
      await page.hover('#row')
      await readable(page, ['#row-link'])
    } finally {
      await close()
    }
  })
}

// --- steps ------------------------------------------------------------------------

const marker = (id) => [`<div class="step-marker" id="${id}-number">1</div>`, `<div class="step-marker"><span class="icon" id="${id}-icon">i</span></div>`]
const STATES = { done: 'is-previous', current: 'is-active', next: '' }
const steps = (color) =>
  Object.entries(STATES)
    .flatMap(([state, kind]) => marker(`${color || 'plain'}-${state}`).map((mark) => `<li class="step-item ${kind} ${color && `is-${color}`}"><a class="step-link is-clickable">${mark}<div class="step-details" ><span class="step-title">Step</span></div></a></li>`))
    .join('')
const STEPS = ['', ...COLORS, 'brand', 'pale'].map((c) => `<div class="b-steps"><nav class="steps is-rounded"><ul class="step-items">${steps(c)}</ul></nav></div>`).join('')

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: number and icon of a step are readable`, async () => {
    const { page, close, seen } = await openColumn(look, mode, STEPS, { before: CUSTOM })
    try {
      await readable(page, ['plain', ...COLORS, 'brand', 'pale'].flatMap((c) => Object.keys(STATES).flatMap((s) => [`#${c}-${s}-number`, `#${c}-${s}-icon`])))
      const [done, next] = [await seen('#plain-done-number'), await seen('#plain-next-number')]
      apart(done.fill, done.behind, 'completed')
      apart(next.fill, next.behind, 'upcoming')
      const current = await seen('#plain-current-number')
      apart(current.edge, current.behind, 'current')
    } finally {
      await close()
    }
  })
}

// --- glass on its wash ----------------------------------------------------------------

// The darkest color of the wash in light mode and the two brightest in dark mode, measured
// in pictures of windows of 375 to 2560px.
const EDGES = { light: ['rgb(205, 187, 252)'], dark: ['rgb(10, 63, 107)', 'rgb(26, 55, 127)'] }
// Colors whose fill is about as dark as the wash in dark mode; plain is no color.
const DEEP = ['plain', 'primary', 'link', 'danger']
const TEXTS = `<p id="text">Text <a href="#x" id="link">link</a> <strong id="strong">x</strong></p><p class="help" id="help">x</p><p class="heading" id="heading">x</p><p class="has-text-danger" id="danger">x</p>
  ${ROW} ${COLORS.map((c) => `<p class="help is-${c}" id="help-${c}">x</p> <span class="tag is-${c}" id="tag-${c}">x</span> <span class="tag is-${c} is-light" id="tag-light-${c}">x</span>
  <button class="button is-${c} is-outlined" id="outlined-${c}">x</button> <article class="message is-${c}"><div class="message-body" id="message-${c}">x</div></article> <div class="notification is-${c} is-light" id="light-${c}">x</div>`).join('')}
  <div class="box"><p id="box">x</p>${COLORS.map((c) => `<p class="help is-${c}" id="box-${c}">x</p>`).join('')}<a href="#x" id="box-link">x</a></div>
  <div class="upload"><div class="upload-draggable" id="upload">x</div></div>${STEPS}
  ${DEEP.map((c) => `<div class="file has-name is-${c}"><span class="file-label"><span class="file-cta" id="cta-${c}">x</span><span class="file-name" id="name-${c}">x</span></span></div>
  <div class="b-slider is-${c}"><div class="b-slider-track" id="track-${c}"><div class="b-slider-fill" id="fill-${c}" style="width: 50%"></div></div></div>`).join('')}`

for (const [mode, edge] of MODES.flatMap((mode) => EDGES[mode].map((edge) => [mode, edge]))) {
  test(`glass, ${mode}: text is readable on ${edge}, a strongest color of the wash`, async () => {
    const { page, close, seen } = await openColumn('glass', mode, TEXTS, { app: `html { background-color: ${edge} } html::before { display: none }` })
    try {
      await readable(page, ['text', 'link', 'strong', 'help', 'heading', 'danger', 'box', 'box-link', ...COLORS.flatMap((c) => ['help', 'tag', 'tag-light', 'outlined', 'message', 'light', 'box'].map((id) => `${id}-${c}`))].map((id) => `#${id}`))
      await page.hover('#row')
      await readable(page, ['#row-link'])
      const upload = await seen('#upload')
      apart(upload.edge, upload.behind, 'edge of the upload field')
      const current = await seen('#plain-current-number')
      apart(current.edge, current.behind, 'edge of the current step')
      for (const c of DEEP) {
        for (const part of ['cta', 'name']) {
          const { edge: line, behind } = await seen(`#${part}-${c}`)
          if (mode === 'dark' || c === 'plain') apart(line, behind, `edge of ${part}, ${c}`)
          else assert.equal(line, (await seen(`#tag-${c}`)).fill, `edge of ${part}, ${c}: the color itself`)
        }
        if (c === 'plain') continue
        const { fill } = await seen(`#fill-${c}`)
        if (mode === 'dark') apart(fill, (await seen(`#track-${c}`)).fill, `slider, ${c}`)
        else assert.equal(fill, (await seen(`#tag-${c}`)).fill, `slider, ${c}: the color itself`)
      }
    } finally {
      await close()
    }
  })
}

test('the wash has no stronger color than the one the text shades are made for', async () => {
  const { default: pngjs } = await import('pngjs')
  const { contrast } = await import('./harness.mjs')
  for (const mode of MODES) {
    for (const viewport of [{ width: 1280, height: 900 }, { width: 375, height: 800 }]) {
      const { page, close } = await openColumn('glass', mode, '', { viewport })
      try {
        const { data } = pngjs.PNG.sync.read(await page.screenshot())
        const base = mode === 'light' ? 'rgb(0, 0, 0)' : 'rgb(255, 255, 255)'
        let least = Infinity
        // Every 97th pixel: the wash is smooth.
        for (let i = 0; i < data.length; i += 4 * 97) least = Math.min(least, contrast(`rgb(${data[i]}, ${data[i + 1]}, ${data[i + 2]})`, base))
        assert.ok(least >= Math.min(...EDGES[mode].map((edge) => contrast(edge, base))) - 0.1, `${mode}, ${viewport.width}: ${least.toFixed(2)}`)
      } finally {
        await close()
      }
    }
  }
})

// --- parts that need an edge -------------------------------------------------------------

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: slider and upload field have an edge`, async () => {
    const { page, close, seen } = await openColumn(look, mode, `<div class="b-slider"><div class="b-slider-track"><div class="b-slider-thumb-wrapper"><div class="b-slider-thumb" id="thumb" style="width: 20px; height: 20px"></div></div></div></div><div class="upload"><div class="upload-draggable" id="upload">x</div></div>`)
    try {
      const [thumb, upload] = [await seen('#thumb'), await seen('#upload')]
      apart(thumb.edge, thumb.behind, 'thumb on its track')
      apart(upload.edge, upload.behind, 'upload field')
      await computes(page, [['#upload', 'borderTopStyle', 'dashed']])
    } finally {
      await close()
    }
  })
}
