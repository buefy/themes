import { fileURLToPath } from 'node:url'
import path from 'node:path'
import * as sass from 'sass'

export const root = fileURLToPath(new URL('..', import.meta.url))

// Compiles Sass source text that can use the files of this package: @use "src/kit/color".
export function compileSass(source, functions = {}) {
  return sass.compileString(source, { style: 'expanded', quietDeps: true, loadPaths: [root, path.join(root, 'node_modules')], importers: [new sass.NodePackageImporter(root)], functions }).css
}

// The value of a Sass expression, as text.
export function evaluateSass(expression, uses = '') {
  let result
  compileSass(`@use "sass:meta"; ${uses} $_: capture(meta.inspect(${expression}));`, {
    'capture($value)': ([value]) => {
      result = value.assertString().text
      return value
    }
  })
  return result
}

// Specificity of one selector as [ids, classes, elements]. :where() counts nothing,
// :is() and :not() count as the heaviest selector in them.
export function specificity(selector) {
  const total = [0, 0, 0]
  const add = (other) => other.forEach((n, i) => (total[i] += n))
  let rest = ''
  for (let i = 0; i < selector.length; i++) {
    const call = selector.slice(i).match(/^:(where|is|not)\(/)
    if (!call) {
      rest += selector[i]
      continue
    }
    const start = i + call[0].length
    for (let depth = (i = start, 1); (depth += { '(': 1, ')': -1 }[selector[i]] ?? 0); ) i++
    if (call[1] !== 'where') add(splitSelectors(selector.slice(start, i)).map(specificity).sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0])
  }
  const count = (re) => {
    let n = 0
    rest = rest.replace(re, () => (n++, ' '))
    return n
  }
  const attributes = count(/\[[^\]]*\]/g)
  const pseudoElements = count(/::[\w-]+|:(before|after)\b/g)
  add([count(/#[\w-]+/g), attributes + count(/\.[\w-]+/g) + count(/:[\w-]+(\([^)]*\))?/g), pseudoElements + count(/[a-zA-Z][\w-]*/g)])
  return total
}

// "a:is(b, c), d" -> ["a:is(b, c)", "d"]
export function splitSelectors(list) {
  const parts = ['']
  let depth = 0
  for (const c of list) {
    depth += { '(': 1, ')': -1 }[c] ?? 0
    if (c === ',' && !depth) parts.push('')
    else parts[parts.length - 1] += c
  }
  return parts.map((s) => s.trim())
}

// The selector without its :where() parts, which add conditions but no weight.
export function stripWhere(selector) {
  let result = selector
  for (let at; (at = result.search(/:where\(/)) >= 0; ) {
    let end = at + 7
    for (let depth = 1; depth; end++) depth += { '(': 1, ')': -1 }[result[end]] ?? 0
    result = result.slice(0, at) + result.slice(end)
  }
  return result.trim()
}
