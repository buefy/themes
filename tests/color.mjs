// Color math for the tests. No browser needed.

// Computed styles are always rgb(), rgba() or color(srgb ...).
export function parseRgb(value) {
  const m = value.match(/rgba?\(([^)]+)\)/) || value.match(/color\(srgb ([^)]+)\)/)
  if (!m) throw new Error(`cannot parse colour: ${value}`)
  const parts = m[1].split(/[ ,/]+/).filter(Boolean).map(Number)
  const scale = value.startsWith('color(') ? 255 : 1
  return { r: parts[0] * scale, g: parts[1] * scale, b: parts[2] * scale, a: parts[3] ?? 1 }
}

const channel = (c) => {
  const s = c / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
export const luminance = ({ r, g, b }) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
export function contrast(fg, bg) {
  const [hi, lo] = [luminance(parseRgb(fg)), luminance(parseRgb(bg))].sort((a, b) => b - a)
  return (hi + 0.05) / (lo + 0.05)
}
