// When are two themes different at a glance? Everything one may want to tune is in
// this file; tests/difference.mjs measures, tests/difference.test.mjs judges.
//
// Rule A: thirteen properties of a screen, each with its own threshold. Lightness is
// L* (0 black, 100 white).
const hueApart = (a, b) => (a === null || b === null ? (a === b ? 0 : 180) : Math.min(Math.abs(a - b), 360 - Math.abs(a - b)))
const apart = (key, limit) => (a, b) => Math.abs(a[key] - b[key]) >= limit
const other = (...keys) => (a, b) => keys.some((key) => a[key] !== b[key])

export const PROPERTIES = {
  'page tone': (a, b) => apart('pageL', 3)(a, b) || other('pageImage')(a, b),
  'navbar against page': (a, b) => Math.abs(a.navbarL - a.pageL - (b.navbarL - b.pageL)) >= 5,
  // Another kind of edge (line, shadow, none), or a much softer shadow.
  depth: (a, b) => {
    const [small, large] = [a.cardBlur, b.cardBlur].sort((x, y) => x - y)
    return other('cardEdge')(a, b) || (large >= 2 * Math.max(1, small) && large - small >= 8)
  },
  accent: (a, b) => hueApart(a.accentHue, b.accentHue) >= 30, // a gray accent has no hue (null)
  'primary tone': apart('primaryL', 15),
  'text size': apart('textSize', 1),
  'control size': apart('buttonHeight', 4),
  'row height': apart('rowHeight', 6),
  'control shape': apart('buttonRound', 25), // percent of a full pill
  'surface shape': apart('cardRadius', 4),
  'button style': other('buttonStyle'),
  'tab style': other('tabStyle'),
  'table and heading style': other('tableGrid', 'capsTitle')
}
export const MIN_PROPERTIES = 7

// Rule B: the screen as a small gray picture. difference: mean distance of the
// pixels, in percent of the range. correlation: 1 is the same picture.
export const THUMBNAIL = { width: 160, height: 120, minDifference: 4, maxCorrelation: 0.85 }

// Pairs that are still too alike. The suite passes only while exactly these fail:
// a new pair that is too alike fails it, and so does a pair that has become
// different but is still in this list, so remove a pair once its themes are done.
// `npm run test:difference` ignores the list and fails for every pair.
export const STILL_ALIKE = [
  'plain / elevated',
  'plain / fluent',
  'plain / glass',
  'plain / compact',
  'elevated / fluent',
  'elevated / glass',
  'elevated / compact',
  'fluent / glass',
  'fluent / compact',
  'glass / compact'
]
