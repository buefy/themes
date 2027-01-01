// Card, dialog and message of the kit (src/kit/recipes/_surface.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { canEmulateReducedTransparency, launch, shutdown } from './harness.mjs'
import { apart, computes, CUSTOM, EACH, LOOKS, openColumn, readable } from './columns.mjs'

before(launch)
after(shutdown)

const COLORS = ['primary', 'link', 'info', 'success', 'warning', 'danger']
const dialog = (id, box, content) => `<div class="modal is-active ${box}" id="${id}" style="position: static"><div class="modal-background"></div>${content}</div>`
const parts = '<header class="modal-card-head"><p class="modal-card-title">Title</p></header><section class="modal-card-body">Body</section><footer class="modal-card-foot"><button class="button">No</button><button class="button is-primary">Yes</button></footer>'
const BODY = `<div class="card" id="card"><header class="card-header"><p class="card-header-title">Title</p></header><div class="card-content" id="content">Text</div></div>
  <div class="card"><div class="card-content" id="alone">Text</div></div>
  <article class="message" id="message"><div class="message-body">Text <a href="#x">link</a> <strong>strong</strong></div></article>
  ${COLORS.map((c) => `<article class="message is-${c}" id="message-${c}"><div class="message-body">Text <a href="#x">link</a> <strong>strong</strong></div></article> <div class="notification is-${c} is-light" id="light-${c}">Text</div> <div class="notification is-${c}" id="notification-${c}">Text</div>`).join('')}
  <article class="message is-info" id="headed"><header class="message-header"><p>Title</p></header><div class="message-body">Text</div></article>
  ${dialog('dialog', 'dialog', `<div class="modal-card animation-content">${parts}</div>`)}
  ${dialog('modal', '', `<div class="animation-content"><div class="modal-card">${parts}</div></div>`)}
  ${dialog('full', 'is-full-screen', `<div class="animation-content"><div class="modal-card">${parts}</div></div>`)}`

for (const [look, mode] of EACH) {
  test(`${look}, ${mode}: card`, async () => {
    const { page, close, seen } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['.card-header-title', '#content'])
      const [head, content] = [await seen('.card-header'), await seen('#content')]
      assert.equal(head.fill !== content.fill, look === 'compact', 'strip')
      const line = look === 'fluent' || look === 'compact'
      await computes(page, [
        ['.card-header', 'boxShadow', line ? /0px -1px 0px 0px inset$/ : 'none'],
        ['.card-header-title', 'textTransform', look === 'compact' ? 'uppercase' : 'none'],
        ['#card', 'borderTopLeftRadius', { elevated: '20px', fluent: '8px', glass: '24px', compact: '3px' }[look]],
        ['#card', 'boxShadow', /rgb/],
        // Without a line, head and content are one block of text.
        ['#content', 'paddingTop', { elevated: '12px', glass: '11.25px' }[look] ?? /^1[0-9]/],
        ['#alone', 'paddingTop', { elevated: '24px', fluent: /^16/, glass: /^2[0-2]/, compact: /^1[12]/ }[look]]
      ])
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: message`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      await readable(page, ['message', ...COLORS.map((c) => `message-${c}`)].flatMap((id) => ['', ' a', ' strong'].map((s) => `#${id} .message-body${s}`)))
      await readable(page, ['#headed .message-header', ...COLORS.flatMap((c) => [`#light-${c}`, `#notification-${c}`])])
      const body = await seen('#message-danger .message-body')
      const start = await css('#message-danger .message-body', 'borderLeftWidth')
      assert.equal(start, look === 'compact' ? '2px' : '0px')
      assert.equal(body.fill === (await seen('#message-success .message-body')).fill, look === 'compact', 'the color is in the fill, or in the bar')
      if (look === 'compact') apart(await css('#message-danger .message-body', 'borderLeftColor'), body.fill, 'bar')
      assert.equal(body.ring !== body.behind, look !== 'elevated', `line: ${body.shadow}`)
      assert.equal(await css('#message-danger .message-body', 'borderTopRightRadius'), { elevated: '20px', fluent: '4px', glass: '24px', compact: '2px' }[look])
      const filled = await seen('#notification-danger')
      assert.equal(filled.ring, filled.behind, 'a filled notification stays as it is')
    } finally {
      await close()
    }
  })

  test(`${look}, ${mode}: dialog`, async () => {
    const { page, close, seen, css } = await openColumn(look, mode, BODY)
    try {
      for (const id of ['dialog', 'modal']) {
        await readable(page, [`#${id} .modal-card-title`, `#${id} .modal-card-body`, `#${id} .button`, `#${id} .button.is-primary`])
        const [head, body, foot] = [await seen(`#${id} .modal-card-head`), await seen(`#${id} .modal-card-body`), await seen(`#${id} .modal-card-foot`)]
        assert.equal(head.fill !== body.fill, look === 'compact', `${id}: strip at the top`)
        assert.equal(foot.fill !== body.fill, look === 'fluent', `${id}: strip at the bottom`)
        const radius = { elevated: '28px', fluent: '8px', glass: '28px', compact: '3px' }[look]
        await computes(page, [
          [`#${id} .modal-card-head`, 'borderBottomWidth', look === 'compact' ? '1px' : '0px'],
          [`#${id} .modal-card-foot`, 'borderTopWidth', look === 'compact' || look === 'fluent' ? '1px' : '0px'],
          [`#${id} .modal-card-head`, 'boxShadow', 'none'],
          [`#${id} .modal-card-head`, 'borderTopLeftRadius', radius],
          [`#${id} .modal-card-foot`, 'borderBottomLeftRadius', radius],
          [`#${id} .modal-card`, 'boxShadow', /rgb/]
        ])
      }
      await computes(page, [
        ['#full .modal-card-head', 'borderTopLeftRadius', '0px'],
        ['#full .modal-card-foot', 'borderBottomLeftRadius', '0px'],
        ['#dialog .modal-background', 'backdropFilter', look === 'glass' ? 'blur(6px)' : 'none'],
        ['#dialog .modal-card', 'backdropFilter', 'none']
      ])
      if (look === 'glass') assert.match(await css('#dialog .modal-card', 'backdropFilter', '::before'), /blur\(24px\)/)
      assert.match(await css('#dialog .modal-background', 'backgroundColor'), /rgba/)
    } finally {
      await close()
    }
  })
}

test('less transparency: no blur, solid cards and dialogs', { skip: !canEmulateReducedTransparency }, async () => {
  for (const mode of ['light', 'dark']) {
    const { page, close } = await openColumn('glass', mode, BODY, { reducedTransparency: true })
    try {
      await computes(page, [
        ['#card', 'backgroundColor', /^rgb\(/],
        ['#dialog .modal-card', 'backgroundColor', /^rgb\(/],
        ['#dialog .modal-background', 'backdropFilter', 'none']
      ])
    } finally {
      await close()
    }
  }
})

test('a dialog can have a line under its head and no strip', async () => {
  const { page, close, seen } = await openColumn('fluent', 'light', BODY, { change: 'map.set($look, controls, dialog-head, line)' })
  try {
    assert.equal((await seen('#dialog .modal-card-head')).fill, (await seen('#dialog .modal-card-body')).fill)
    await computes(page, [['#dialog .modal-card-head', 'borderBottomWidth', '1px'], ['#modal .modal-card-head', 'borderBottomWidth', '1px']])
  } finally {
    await close()
  }
})

test("an app's own colors win", async () => {
  const app = '.card { --bulma-card-header-background-color: rgb(1, 2, 3) } .modal { --bulma-modal-card-head-background-color: rgb(4, 5, 6) } .message-body { background-color: rgb(7, 8, 9) }'
  for (const look of LOOKS) {
    const { page, close } = await openColumn(look, 'light', BODY, { app })
    try {
      await computes(page, [
        ['.card-header', 'backgroundColor', 'rgb(1, 2, 3)'],
        ['#dialog .modal-card-head', 'backgroundColor', 'rgb(4, 5, 6)'],
        ['.message-body', 'backgroundColor', 'rgb(7, 8, 9)']
      ])
    } finally {
      await close()
    }
  }
})

const px = (value) => Math.round(parseFloat(value) * 100) / 100

test('small gaps between a heading, its number and what follows, and between title and subtitle', async () => {
  const body = '<div class="box"><p class="heading" id="heading">Orders</p><p class="title is-4" id="number">12</p><span class="tag">new</span></div><h1 class="title" id="title">T</h1><h2 class="subtitle" id="subtitle">S</h2><div class="notification is-info"><p class="heading" id="on-color">x</p></div><i id="weak" style="color: var(--bulma-text-weak)">x</i><b id="body">x</b>'
  for (const [look, mode] of EACH) {
    const { page, close, css } = await openColumn(look, mode, body)
    try {
      for (const id of ['#number', '#title']) assert.equal(px(await css(id, 'marginBottom')), px(parseFloat(await css(id, 'fontSize')) / 4), `${look}: ${id}`)
      assert.equal(await css('#heading', 'color'), await css('#weak', 'color'), look)
      assert.notEqual(await css('#on-color', 'color'), await css('#weak', 'color'), 'on a color, the text of that color')
      const caps = look === 'compact'
      await computes(page, [
        ['#heading', 'textTransform', caps ? 'uppercase' : 'none'],
        ['#heading', 'fontWeight', caps ? '600' : '400'],
        ['#heading', 'letterSpacing', caps ? /px/ : 'normal']
      ])
      assert.equal((await css('#heading', 'fontSize')) === (await css('#body', 'fontSize')), !caps, look)
    } finally {
      await close()
    }
  }
})

test('the title of a message: like the text below it with a line between, or filled', async () => {
  for (const [look, mode] of EACH) {
    const { page, close, seen, css } = await openColumn(look, mode, BODY.replace('id="headed"', 'id="headed" style="--was: 1"'))
    try {
      const [head, body] = [await seen('#headed .message-header'), await seen('#headed .message-body')]
      const like = look === 'fluent' || look === 'compact'
      assert.equal(head.fill === body.fill, like, `${look}: fill`)
      assert.equal(head.text === body.text, like, `${look}: text`)
      if (like) {
        await computes(page, [['#headed .message-header', 'borderBottomWidth', '1px'], ['#headed .message-header', 'fontWeight', '600']])
        // The color itself, as in a notification.
        assert.equal(await css('#headed .message-header', 'borderBottomColor'), await css('#notification-info', 'backgroundColor'))
        assert.equal(await css('#headed .message-header', 'borderLeftWidth'), await css('#headed .message-body', 'borderLeftWidth'), 'the bar goes on')
        // One line at each side, none between the parts except for the border.
        assert.ok(!/0px 1px 0px 0px inset/.test(await css('#headed .message-body', 'boxShadow')), 'no line at the top of the text')
      }
    } finally {
      await close()
    }
  }
})

test('fluent: a notification without a color is a surface with a line', async () => {
  const body = `<div class="notification" id="plain">x <code id="code">c</code></div>${COLORS.map((c) => `<div class="notification is-${c}" id="n-${c}">x</div>`).join('')}<div class="notification is-brand" id="n-brand">x</div>`
  for (const [mode, fill, line] of [['light', 'rgb(255, 255, 255)', 'rgb(209, 209, 209)'], ['dark', 'rgb(41, 41, 41)', 'rgb(82, 82, 82)']]) {
    const { page, close, seen } = await openColumn('fluent', mode, body, { before: CUSTOM })
    try {
      const plain = await seen('#plain')
      assert.equal(plain.fill, fill)
      assert.equal(plain.ring, line)
      assert.notEqual((await seen('#code')).fill, plain.fill)
      for (const c of [...COLORS, 'brand']) {
        const colored = await seen(`#n-${c}`)
        assert.equal(colored.ring, colored.behind, `${c}: no line`)
        assert.notEqual(colored.fill, plain.fill, c)
      }
      await readable(page, ['#plain', '#code', ...COLORS.map((c) => `#n-${c}`), '#n-brand'])
    } finally {
      await close()
    }
  }
})

test('less transparency: messages and light notifications are solid too', { skip: !canEmulateReducedTransparency }, async () => {
  for (const mode of ['light', 'dark']) {
    const { page, close } = await openColumn('glass', mode, BODY, { reducedTransparency: true })
    try {
      const all = COLORS.flatMap((c) => [`#message-${c} .message-body`, `#light-${c}`])
      await computes(page, all.map((selector) => [selector, 'backgroundColor', /^rgb\(/]))
      await readable(page, all)
    } finally {
      await close()
    }
  }
})

const panel = (id, kind = '') => `<nav class="panel ${kind}" id="${id}"><p class="panel-heading">Heading</p><p class="panel-tabs"><a class="is-active">All</a><a>Some</a></p><a class="panel-block is-active">One</a><a class="panel-block">Two</a></nav>`

test('a panel is a surface like a card, and all of it is readable', async () => {
  const kinds = ['', ...COLORS.map((c) => `is-${c}`), 'is-brand', 'is-pale']
  const body = `<div class="card" id="card"><div class="card-content">x</div></div>${kinds.map((kind) => panel(`panel-${kind}`, kind)).join('')}`
  for (const [look, mode] of EACH) {
    const { page, close, css } = await openColumn(look, mode, body, { before: CUSTOM })
    try {
      await readable(page, kinds.flatMap((kind) => ['.panel-heading', '.panel-tabs a.is-active', '.panel-tabs a:last-child', '.panel-block.is-active', '.panel-block:last-child'].map((part) => `#panel-${kind} ${part}`)))
      for (const prop of ['backgroundColor', 'boxShadow', 'borderTopWidth', 'borderTopColor', 'borderTopLeftRadius']) assert.equal(await css('#panel-', prop), await css('#card', prop), `${look}, ${mode}: ${prop}`)
    } finally {
      await close()
    }
  }
})

test('the clock of a clockpicker fills its dropdown, which is the only surface', async () => {
  const body = '<div class="b-clockpicker control" style="width: 320px"><div class="dropdown is-inline dropdown-menu-animation"><div class="dropdown-menu"><div class="dropdown-content" id="box"><div class="dropdown-item"><div class="card" id="clock"><header class="card-header" id="head">10:30</header><div class="card-content">x</div></div></div></div></div></div></div>'
  for (const [look, mode] of EACH) {
    const { page, close } = await openColumn(look, mode, body)
    try {
      await computes(page, [
        ['#box', 'paddingLeft', '0px'],
        ['#box', 'paddingTop', '0px'],
        ['#clock', 'boxShadow', 'none'],
        ['#clock', 'borderTopWidth', '0px'],
        ['#clock', 'backgroundColor', 'rgba(0, 0, 0, 0)']
      ])
      const radius = await page.evaluate(() => ['box', 'clock', 'head'].map((id) => getComputedStyle(document.getElementById(id)).borderTopLeftRadius))
      assert.deepEqual(radius, Array(3).fill(radius[0]), `${look}, ${mode}`)
    } finally {
      await close()
    }
  }
})
