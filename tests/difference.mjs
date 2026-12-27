// Measures how much two looks differ on the app screens: computed styles (rule A)
// and small gray pictures (rule B). It needs only the names of the themes and their
// built CSS. The rules and limits are in difference.config.mjs.
import { PNG } from 'pngjs'
import { MIN_PROPERTIES, PROPERTIES, THUMBNAIL } from './difference.config.mjs'
import { openScreen, useTestFont } from './harness.mjs'

export const PLAIN = 'plain'

// Runs in the page. Returns only what the page has; two views together have it all.
function readScreen() {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  const rgba = (color) => {
    canvas.clearRect(0, 0, 1, 1)
    canvas.fillStyle = color
    canvas.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data
    return [r, g, b, a / 255]
  }
  const over = (top, base) => base.map((c, i) => top[i] * top[3] + c * (1 - top[3]))
  const COLOR = /[a-z]+\([^)]*\)/
  // What an element paints behind its content: its first gradient color or its
  // background color, and a layer on ::before (how themes frost a navbar).
  const paints = (el) => {
    const style = getComputedStyle(el)
    const layer = getComputedStyle(el, '::before')
    const gradient = /gradient/.test(style.backgroundImage) && COLOR.exec(style.backgroundImage.replace(/^[a-z-]+\(/, ''))?.[0]
    const own = rgba(gradient || style.backgroundColor)
    return layer.content !== 'none' && layer.zIndex === '-1' ? [own, rgba(layer.backgroundColor)] : [own]
  }
  // The page's own color. A wash on top of it is reported as pageImage instead.
  const page = [document.documentElement, document.body].reduce((base, el) => over(rgba(getComputedStyle(el).backgroundColor), base), [255, 255, 255])
  const seen = (el) => (el === document.body ? page : paints(el).reduce((base, color) => over(color, base), seen(el.parentElement)))
  const lightness = (color) => {
    const [r, g, b] = color.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4))
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y
  }
  const hue = ([r, g, b]) => {
    const max = Math.max(r, g, b)
    const range = max - Math.min(r, g, b)
    if (range < 20) return null
    const sextant = max === r ? (g - b) / range : max === g ? (b - r) / range + 2 : (r - g) / range + 4
    return (sextant * 60 + 360) % 360
  }
  const edge = (el) => {
    const style = getComputedStyle(el)
    let line = parseFloat(style.borderTopWidth) > 0 && rgba(style.borderTopColor)[3] > 0.02
    let blur = 0
    for (const layer of style.boxShadow === 'none' ? [] : style.boxShadow.split(/,(?![^(]*\))/)) {
      if (layer.includes('inset') || rgba(COLOR.exec(layer)[0])[3] < 0.03) continue
      const [, y, radius, spread] = layer.replace(COLOR, '').match(/-?[\d.]+px/g).map(parseFloat)
      if (radius === 0 && spread >= 1) line = true
      else blur = Math.max(blur, radius + Math.abs(y))
    }
    return { cardEdge: line ? 'line' : blur ? 'shadow' : 'none', cardBlur: blur }
  }
  const find = (selector) => document.querySelector(selector)
  const height = (el) => el.getBoundingClientRect().height

  const result = {
    pageL: lightness(page),
    pageImage: [document.documentElement, document.body].some((el) => getComputedStyle(el).backgroundImage !== 'none'),
    navbarL: lightness(seen(find('.s-navbar'))),
    textSize: parseFloat(getComputedStyle(document.body).fontSize)
  }
  const tab = find('.tabs li.is-active a')
  if (tab) {
    const style = getComputedStyle(tab)
    result.tabStyle = parseFloat(style.borderBottomWidth) > 0 ? 'line' : rgba(style.backgroundColor)[3] > 0 ? 'filled' : 'bar'
    result.rowHeight = height(find('.b-table tbody tr'))
    result.tableGrid = parseFloat(getComputedStyle(find('.b-table tbody td:nth-child(3)')).borderLeftWidth) > 0
  }
  const card = find('.card')
  if (card) {
    const primary = find('.s-buttons .button.is-primary')
    const plain = getComputedStyle(find('.s-buttons .button:not([class*="is-"])'))
    const half = height(primary) / 2
    Object.assign(result, edge(card), {
      cardRadius: parseFloat(getComputedStyle(card).borderTopLeftRadius),
      accentHue: hue(seen(primary)),
      primaryL: lightness(seen(primary)),
      buttonHeight: height(primary),
      buttonRound: (Math.min(parseFloat(getComputedStyle(primary).borderTopLeftRadius), half) / half) * 100,
      buttonStyle: parseFloat(plain.borderTopWidth) > 0 && rgba(plain.borderTopColor)[3] > 0.02 ? 'outlined' : 'filled',
      capsTitle: getComputedStyle(find('.card-header-title')).textTransform === 'uppercase'
    })
  }
  return result
}

// A screenshot reduced to a few gray pixels, each the mean of the area it covers.
function thumbnail(file) {
  const { width, height } = THUMBNAIL
  const png = PNG.sync.read(file)
  const sum = new Float64Array(width * height)
  const count = new Float64Array(width * height)
  for (let y = 0; y < png.height; y++) {
    for (let x = 0; x < png.width; x++) {
      const from = (y * png.width + x) * 4
      const to = Math.floor((y * height) / png.height) * width + Math.floor((x * width) / png.width)
      sum[to] += 0.2126 * png.data[from] + 0.7152 * png.data[from + 1] + 0.0722 * png.data[from + 2]
      count[to]++
    }
  }
  return sum.map((v, i) => v / count[i])
}

// One look in one color scheme. css: use this stylesheet instead of dist/<look>.css.
export async function measure(look, os, { css, htmlAttrs } = {}) {
  const styles = {}
  let picture
  for (const view of ['overview', 'form']) {
    const { page, close } = await openScreen({ theme: look === PLAIN ? null : look, css, os, view, htmlAttrs })
    try {
      Object.assign(styles, await page.evaluate(readScreen))
      if (view === 'overview') {
        // Text is hidden: solid test glyphs would outweigh the surfaces around them.
        await useTestFont(page)
        await page.addStyleTag({ content: '*, ::placeholder { -webkit-text-fill-color: transparent !important }' })
        picture = thumbnail(await page.screenshot({ animations: 'disabled' }))
      }
    } finally {
      await close()
    }
  }
  return { styles, picture }
}

export function compare(a, b) {
  const properties = Object.keys(PROPERTIES).filter((name) => PROPERTIES[name](a.styles, b.styles))
  const n = a.picture.length
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / n
  const [meanA, meanB] = [mean(a.picture), mean(b.picture)]
  let distance = 0, shared = 0, varianceA = 0, varianceB = 0
  for (let i = 0; i < n; i++) {
    const [x, y] = [a.picture[i] - meanA, b.picture[i] - meanB]
    distance += Math.abs(a.picture[i] - b.picture[i])
    shared += x * y
    varianceA += x * x
    varianceB += y * y
  }
  const difference = (distance / n / 255) * 100
  const correlation = shared / Math.sqrt(varianceA * varianceB)
  return {
    properties,
    difference,
    correlation,
    enough: properties.length >= MIN_PROPERTIES && difference >= THUMBNAIL.minDifference && correlation <= THUMBNAIL.maxCorrelation
  }
}

export const describe = ({ properties, difference, correlation }) =>
  `${properties.length} of ${Object.keys(PROPERTIES).length} properties differ (${properties.join(', ') || 'none'}); gray pictures: ${difference.toFixed(1)}% apart, correlation ${correlation.toFixed(2)}`
