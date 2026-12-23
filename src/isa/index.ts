export const abi =
  'zero ra sp gp tp t0 t1 t2 s0 s1 a0 a1 a2 a3 a4 a5 a6 a7 s2 s3 s4 s5 s6 s7 s8 s9 s10 s11 t3 t4 t5 t6'.split(
    ' ',
  )
export const aluOps = ['add', 'sll', 'slt', 'sltu', 'xor', 'srl', 'or', 'and', 'sub', 'sra']
export const controls = {
  RegWrite: 1,
  ALUSrc: 1,
  ASel: 2,
  ALUOp: 4,
  MemRead: 1,
  MemWrite: 1,
  MemToReg: 2,
  Branch: 1,
  PCSrc: 2,
}
export type Control = Record<keyof typeof controls, number>
export const idle = Object.fromEntries(Object.keys(controls).map((name) => [name, 0])) as Control
export type Format = 'R' | 'I' | 'H' | 'S' | 'B' | 'U' | 'J' | 'N'
export type Spec = {
  name: string
  format: Format
  opcode: number
  f3?: number
  f7?: number
  exact?: number
  control: Control
  memory?: boolean
  stop?: boolean
}
export const rv32i: Spec[] = []
function define(
  name: string,
  format: Format,
  opcode: number,
  signals: Partial<Control>,
  f3?: number,
  f7?: number,
  extra: Partial<Spec> = {},
) {
  rv32i.push({ name, format, opcode, f3, f7, control: { ...idle, ...signals }, ...extra })
}
const write = { RegWrite: 1 },
  immediate = { ...write, ALUSrc: 1 }
aluOps.forEach((name, ALUOp) => {
  const f3 = [0, 1, 2, 3, 4, 5, 6, 7, 0, 5][ALUOp],
    f7 = ALUOp >= 8 ? 32 : 0
  define(name, 'R', 0x33, { ...write, ALUOp }, f3, f7)
  if (name === 'sub') return
  const shift = [1, 5].includes(f3)
  define(
    name === 'sltu' ? 'sltiu' : name + 'i',
    shift ? 'H' : 'I',
    0x13,
    { ...immediate, ALUOp },
    f3,
    shift ? f7 : undefined,
  )
})
for (const [f3, name] of ['lb', 'lh', 'lw', '', 'lbu', 'lhu'].entries())
  if (name) define(name, 'I', 3, { ...immediate, MemRead: 1, MemToReg: 1 }, f3, undefined, { memory: true })
for (const [f3, name] of ['sb', 'sh', 'sw'].entries())
  define(name, 'S', 0x23, { ALUSrc: 1, MemWrite: 1 }, f3, undefined, { memory: true })
for (const [f3, name] of ['beq', 'bne', '', '', 'blt', 'bge', 'bltu', 'bgeu'].entries())
  if (name) define(name, 'B', 0x63, { Branch: 1 }, f3)
define('lui', 'U', 0x37, { ...immediate, ASel: 2 })
define('auipc', 'U', 0x17, { ...immediate, ASel: 1 })
define('jal', 'J', 0x6f, { ...immediate, ASel: 1, PCSrc: 1, MemToReg: 2 })
define('jalr', 'I', 0x67, { ...immediate, PCSrc: 2, MemToReg: 2 }, 0)
define('ecall', 'N', 0x73, {}, 0, 0, { exact: 0x73, stop: true })
define('ebreak', 'N', 0x73, {}, 0, 0, { exact: 0x100073, stop: true })
define('fence', 'N', 0x0f, {}, 0)
export function registry(groups: Spec[][]) {
  const specs = groups.flat()
  const names = new Map(specs.map((s) => [s.name, s]))
  const lookup = (word: number) =>
    specs.find(
      (s) =>
        s.opcode === (word & 127) &&
        (s.f3 === undefined || s.f3 === ((word >>> 12) & 7)) &&
        (s.f7 === undefined || s.f7 === word >>> 25) &&
        (s.exact === undefined || s.exact === word >>> 0),
    )
  return { names, lookup, specs }
}
export const isa = registry([rv32i])
export function sign(n: number, width: number) {
  return (n << (32 - width)) >> (32 - width)
}
type Parts = { rd: number; rs1: number; rs2: number; imm: number }
const pack: Record<Format, (i: number) => number> = {
  R: () => 0,
  N: () => 0,
  I: (i) => i << 20,
  H: (i) => (i & 31) << 20,
  S: (i) => ((i & 31) << 7) | ((i & 0xfe0) << 20),
  B: (i) => ((i & 0x1000) << 19) | ((i & 0x800) >> 4) | ((i & 0x7e0) << 20) | ((i & 30) << 7),
  U: (i) => i << 12,
  J: (i) => ((i & 0x100000) << 11) | ((i & 0x7fe) << 20) | ((i & 0x800) << 9) | (i & 0xff000),
}
export function encode(s: Spec, { rd, rs1, rs2, imm }: Parts) {
  return (
    s.exact ??
    (s.opcode |
      (rd << 7) |
      ((s.f3 ?? 0) << 12) |
      (rs1 << 15) |
      (rs2 << 20) |
      ((s.f7 ?? 0) << 25) |
      pack[s.format](imm)) >>>
      0
  )
}
const unpack: Record<Format, (w: number) => number> = {
  R: () => 0,
  N: () => 0,
  I: (w) => w >> 20,
  H: (w) => (w >>> 20) & 31,
  S: (w) => sign(((w >>> 25) << 5) | ((w >>> 7) & 31), 12),
  B: (w) =>
    sign(
      ((w >>> 31) << 12) | (((w >>> 7) & 1) << 11) | (((w >>> 25) & 63) << 5) | (((w >>> 8) & 15) << 1),
      13,
    ),
  J: (w) =>
    sign(((w >>> 31) << 20) | (w & 0xff000) | (((w >>> 20) & 1) << 11) | (((w >>> 21) & 1023) << 1), 21),
  U: (w) => w & 0xfffff000,
}
export function decode(word: number, table = isa) {
  const spec = table.lookup(word)
  if (!spec) throw Error('Unknown instruction encoding')
  return {
    spec,
    rd: (word >>> 7) & 31,
    rs1: (word >>> 15) & 31,
    rs2: (word >>> 20) & 31,
    imm: unpack[spec.format](word),
    opcode: word & 127,
    funct3: (word >>> 12) & 7,
    funct7: word >>> 25,
  }
}
