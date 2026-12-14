export function assert(ok, message) {
  if (!ok) throw new RangeError(message)
}
const lines = (s) =>
  s
    .trim()
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
function number(s, min = 0, max = 1e6) {
  const n = Number(s)
  assert(
    typeof s === 'string' &&
      s.trim() &&
      Number.isFinite(n) &&
      n >= min &&
      n <= max,
    'Expected a number between ' + min + ' and ' + max,
  )
  return n
}
function integer(s, min = 0, max = 1000000) {
  const value = number(s, min, max)
  assert(Number.isInteger(value), 'Expected a whole number')
  return value
}
function fields(s, n, sep = '|') {
  const a = s.split(sep).map((x) => x.trim())
  assert(
    a.length === n && a.every(Boolean),
    'Expected ' + n + ' fields separated by ' + sep,
  )
  return a
}
export function compute(input) {
  const [window, ...events] = lines(input),
    limit = integer(window, 1)
  const ranges = events
    .map((s) => {
      const [a, b] = fields(s, 2).map((x) => integer(x, 0, limit))
      assert(b > a, 'Incident end must follow start')
      return [a, b]
    })
    .sort((a, b) => a[0] - b[0])
  const merged = []
  for (const [a, b] of ranges) {
    const prior = merged.at(-1)
    if (prior && prior[1] >= a) prior[1] = Math.max(prior[1], b)
    else merged.push([a, b])
  }
  const lost = merged.reduce((n, [a, b]) => n + b - a, 0)
  return {
    summary:
      ((100 * (limit - lost)) / limit).toFixed(3) +
      '% uptime · ' +
      lost +
      ' min lost',
    columns: ['Start', 'End', 'Duration'],
    rows: merged.map(([a, b]) => [a, b, b - a]),
  }
}
export const example = '1440\n20 | 40\n35 | 50\n120 | 135'
