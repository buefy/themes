// Card, dialog and message of the kit (src/kit/recipes/_surface.scss).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { canEmulateReducedTransparency, launch, shutdown } from './harness.mjs'
import { apart, computes, EACH, LOOKS, openColumn, readable } from './columns.mjs'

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
      assert.equal(await css('#notification-danger', 'boxShadow'), 'none', 'a filled notification stays as it is')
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
        ['#dialog .modal-card', 'backdropFilter', look === 'glass' ? /blur\(24px\)/ : 'none']
      ])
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
