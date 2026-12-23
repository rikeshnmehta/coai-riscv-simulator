import { abi, encode, isa, sign, type Format } from '../isa'
import { count, numberValue, pseudo } from '../isa/pseudo'
export const DATA = 0x1000
export type Diagnostic = { line: number; message: string }
export type Instruction = { line: number; source: string; word: number }
export type Program = { text: Map<number, Instruction>; data: Map<number, number>; errors: Diagnostic[] }
const registers = new Map(abi.map((name, i) => [name, i]))
registers.set('fp', 8)
function reg(s: string) {
  const name = s.toLowerCase()
  const n = registers.get(name) ?? (/^x\d+$/.test(name) ? Number(name.slice(1)) : NaN)
  if (!(n >= 0 && n < 32)) throw Error(`Unknown register '${s}'`)
  return n
}
function resolve(s: string, labels: Map<string, number>): number {
  const m = s.match(/^%(hi|lo)\(([^()]+)\)$/)
  if (m) {
    const value = resolve(m[2], labels)
    return m[1] === 'hi' ? (value + 2048) >>> 12 : sign(value, 12)
  }
  return labels.get(s) ?? numberValue(s)
}
function range(v: number, min: number, max: number) {
  if (v < min || v > max) throw Error(`Immediate ${v} outside ${min} … ${max}`)
  return v
}
function instruction([op, ...args]: string[], pc: number, labels: Map<string, number>) {
  const spec = isa.names.get(op)
  if (!spec) throw Error(`Unknown RV32I instruction '${op}'`)
  if (op === 'jal' && args.length === 1) args.unshift('ra')
  if (op === 'jalr' && args.length === 1) args = ['ra', args[0], '0']
  if (spec.memory || op === 'jalr') {
    const m = args[1]?.match(/^(.*)\((\w+)\)$/)
    if (m && args.length === 2) args = [args[0], m[2], m[1] || '0']
  }
  if (op === 'fence') {
    if (!args.length) args = ['iorw', 'iorw']
    count(args, 2)
    const mask = (s: string) => {
      if (!/^[iorw]+$/.test(s)) throw Error('Expected a fence mask such as rw')
      return [...s].reduce((v, c) => v | (1 << 'wroi'.indexOf(c)), 0)
    }
    return ((mask(args[0]) << 24) | (mask(args[1]) << 20) | 15) >>> 0
  }
  const fmt = spec.format
  count(args, fmt === 'N' ? 0 : ['U', 'J'].includes(fmt) ? 2 : 3)
  const p = { rd: 0, rs1: 0, rs2: 0, imm: 0 }
  const [a, b, c] = args
  const value = (v: string) => resolve(v, labels)
  const offset = (v: string, bits: number) => {
    const n = labels.has(v) ? value(v) - pc : value(v)
    if (n % 2) throw Error('Branch and jump offsets must be even')
    return range(n, -(2 ** (bits - 1)), 2 ** (bits - 1) - 2)
  }
  const iType = () => {
    p.rd = reg(a)
    p.rs1 = reg(b)
    p.imm = range(value(c), -2048, 2047)
  }
  const parse: Record<Format, () => void> = {
    R: () => {
      p.rd = reg(a)
      p.rs1 = reg(b)
      p.rs2 = reg(c)
    },
    I: iType,
    H: () => {
      iType()
      range(p.imm, 0, 31)
    },
    S: () => {
      p.rs2 = reg(a)
      p.rs1 = reg(b)
      p.imm = range(value(c), -2048, 2047)
    },
    B: () => {
      p.rs1 = reg(a)
      p.rs2 = reg(b)
      p.imm = offset(c, 13)
    },
    U: () => {
      p.rd = reg(a)
      p.imm = range(value(b), -524288, 1048575)
    },
    J: () => {
      p.rd = reg(a)
      p.imm = offset(b, 21)
    },
    N: () => {},
  }
  parse[fmt]()
  return encode(spec, p)
}

export function assemble(source: string): Program {
  const text = new Map<number, Instruction>(),
    data = new Map<number, number>(),
    labels = new Map<string, number>()
  const errors: Diagnostic[] = [],
    secondPass: { line: number; emit: () => void }[] = []
  let pc = 0,
    addr = DATA,
    inData = false
  function attempt(line: number, fn: () => void) {
    try {
      fn()
    } catch (e) {
      errors.push({ line, message: (e as Error).message })
    }
  }
  source.split(/\r?\n/).forEach((raw, i) =>
    attempt(i + 1, () => {
      const line = i + 1
      let s = raw.replace(/"(?:[^"\\]|\\.)*"|#.*|\/\/.*|;.*/g, (m) => (m.startsWith('"') ? m : '')).trim()
      for (let m; (m = s.match(/^([a-z_.$][\w.$]*):/i));) {
        if (labels.has(m[1])) throw Error(`Duplicate label '${m[1]}'`)
        labels.set(m[1], inData ? addr : pc)
        s = s.slice(m[0].length).trim()
      }
      if (!s) return
      const op = s.split(/\s+/)[0].toLowerCase(),
        rest = s.slice(op.length).trim()
      if (['.globl', '.global'].includes(op)) return
      if (['.text', '.data'].includes(op)) {
        inData = op === '.data'
        return
      }
      if (inData && ['.string', '.asciz', '.ascii'].includes(op)) {
        if (!rest.startsWith('"')) throw Error('Expected a double-quoted string')
        const bytes = new TextEncoder().encode(JSON.parse(rest))
        for (const byte of bytes) data.set(addr++, byte)
        if (op !== '.ascii') data.set(addr++, 0)
        return
      }
      if (/(^,|,\s*,|,$)/.test(rest)) throw Error('Missing operand')
      const args = rest ? rest.replace(/\(\s*(\w+)\s*\)/g, '($1)').split(/[\s,]+/) : []
      if (inData) {
        if (op === '.space' || op === '.align') {
          count(args, 1)
          const n = range(numberValue(args[0]), 0, op === '.space' ? 1048576 : 20)
          addr = op === '.space' ? addr + n : Math.ceil(addr / 2 ** n) * 2 ** n
          return
        }
        const size = new Map([
          ['.byte', 1],
          ['.half', 2],
          ['.word', 4],
        ]).get(op)
        if (!size || !args.length) throw Error('Expected a data directive with values or .text')
        for (const v of args) {
          const base = addr
          addr += size
          secondPass.push({
            line,
            emit: () => {
              const n = range(resolve(v, labels), -(2 ** (size * 8 - 1)), 2 ** (size * 8) - 1)
              for (let k = 0; k < size; k++) data.set(base + k, (n >>> (k * 8)) & 255)
            },
          })
        }
        return
      }
      const expansion = pseudo.get(op)?.(args) ?? [[op, ...args]]
      for (const tokens of expansion) {
        const address = pc
        pc += 4
        secondPass.push({
          line,
          emit: () => text.set(address, { line, source: s, word: instruction(tokens, address, labels) }),
        })
      }
    }),
  )
  for (const { line, emit } of secondPass) attempt(line, emit)
  if (!errors.length && !text.size) errors.push({ line: 1, message: 'Add at least one instruction to .text' })
  return { text, data, errors: errors.sort((a, b) => a.line - b.line) }
}
