import { sign } from './index'
export function numberValue(s: string) {
  if (!/^[+-]?(?:0x[\da-f]+|0b[01]+|\d+)$/i.test(s))
    throw Error(`Expected a number or known label, got '${s}'`)
  const n = Number(s.replace(/^[+-]/, '')) * (s.startsWith('-') ? -1 : 1)
  if (n < -2147483648 || n > 4294967295) throw Error('Value outside 32-bit range')
  return n
}
export function count(args: string[], n: number) {
  if (args.length !== n) throw Error(`Expected ${n} operand${n === 1 ? '' : 's'}, received ${args.length}`)
}
type Expand = (args: string[]) => string[][]
export const pseudo = new Map<string, Expand>([
  [
    'mv',
    (a) => {
      count(a, 2)
      return [['addi', ...a, '0']]
    },
  ],
  [
    'nop',
    (a) => {
      count(a, 0)
      return [['addi', 'zero', 'zero', '0']]
    },
  ],
  [
    'j',
    (a) => {
      count(a, 1)
      return [['jal', 'zero', a[0]]]
    },
  ],
  [
    'ret',
    (a) => {
      count(a, 0)
      return [['jalr', 'zero', 'ra', '0']]
    },
  ],
  [
    'li',
    (a) => {
      count(a, 2)
      const [rd, value] = a,
        n = numberValue(value) | 0,
        lo = sign(n, 12)
      if (n === lo) return [['addi', rd, 'zero', String(n)]]
      return [
        ['lui', rd, String((n - lo) >>> 12)],
        ['addi', rd, rd, String(lo)],
      ]
    },
  ],
  // Fixed length lets the second pass resolve forward data labels.
  [
    'la',
    (a) => {
      count(a, 2)
      return [
        ['lui', a[0], `%hi(${a[1]})`],
        ['addi', a[0], a[0], `%lo(${a[1]})`],
      ]
    },
  ],
])
