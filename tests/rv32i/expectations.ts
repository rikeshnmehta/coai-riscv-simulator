// A verification model independent of the simulator, its instruction table and HDL.
// Register and memory effects are recorded by reference.py, never inferred from this model.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Change = { pc: number; reg?: [number, number]; write?: [number, string] }
export type Example = {
  name: string
  source: string
  words: number[]
  data: string
  steps: Change[]
  halt: string
}
type Signals = Record<string, number>
type Ports = { inputs: Signals; outputs: Signals }
export type State = { pc: number; regs: number[]; mem: Signals }
export const waves = [
  ['pc'],
  ['fetch'],
  ['decode', 'imm'],
  ['control', 'regs'],
  ['muxA', 'muxB', 'branch'],
  ['alu'],
  ['mem', 'next'],
  ['wb'],
  ['clock'],
]
export const titles: Record<string, string> = {
  pc: 'PC',
  fetch: 'Instruction memory',
  decode: 'Decode',
  imm: 'ImmGen',
  control: 'Control unit',
  regs: 'Register file',
  muxA: 'Mux A',
  muxB: 'Mux B',
  branch: 'Comparator',
  alu: 'ALU',
  mem: 'Data memory',
  next: 'Next PC',
  wb: 'Writeback',
  clock: 'Clock edge',
}
export const required =
  'add sub and or xor sll srl sra slt sltu addi andi ori xori slli srli srai slti sltiu lb lbu lh lhu lw sb sh sw beq bne blt bge bltu bgeu lui auipc jal jalr ecall ebreak'.split(
    ' ',
  )
export const pseudos = ['mv', 'li', 'nop', 'j', 'ret']
const dir = join(process.cwd(), 'tests', 'rv32i')
const reference: Record<string, Omit<Example, 'name' | 'source'>> = JSON.parse(
  readFileSync(join(dir, 'expected.json'), 'utf8'),
)
export const examples = Object.entries(reference).map(([name, test]) => ({
  name,
  ...test,
  source: readFileSync(join(dir, 'programs', name + '.s'), 'utf8'),
}))

function bytes(address: number, hex: string) {
  return Object.fromEntries([...Buffer.from(hex, 'hex')].map((v, i) => [address + i, v]))
}
export function start(example: Example): State {
  return { pc: 0, regs: Array(32).fill(0), mem: bytes(0x1000, example.data) }
}
export function advance(before: State, delta: Change): State {
  const regs = before.regs.slice()
  if (delta.reg) regs[delta.reg[0]] = delta.reg[1]
  return { pc: delta.pc, regs, mem: delta.write ? { ...before.mem, ...bytes(...delta.write) } : before.mem }
}

const u = (v: number) => v >>> 0
const signed = (n: number, bits: number) => (n >= 2 ** (bits - 1) ? n - 2 ** bits : n)
const bit = (b: boolean) => Number(b)
const block = (inputs: Signals, outputs: Signals): Ports => ({ inputs, outputs })
export function predict(word: number, { pc, regs, mem }: State) {
  // Slice raw fields even when they encode part of an immediate rather than a register.
  const field = (high: number, low: number) => Math.floor(word / 2 ** low) % 2 ** (high - low + 1)
  const opcode = field(6, 0),
    rd = field(11, 7),
    funct3 = field(14, 12),
    rs1 = field(19, 15),
    rs2 = field(24, 20),
    funct7 = field(31, 25)
  const r = opcode === 51,
    i = opcode === 19,
    load = opcode === 3,
    store = opcode === 35,
    branch = opcode === 99
  const lui = opcode === 55,
    auipc = opcode === 23,
    jal = opcode === 111,
    jalr = opcode === 103
  const shift = i && (funct3 === 1 || funct3 === 5)
  const alternate = field(30, 30) === 1
  const ALUOp = r || i ? (r && funct3 === 0 && alternate ? 8 : funct3 === 5 && alternate ? 9 : funct3) : 0
  const aluName = ['add', 'sll', 'slt', 'sltu', 'xor', 'srl', 'or', 'and', 'sub', 'sra'][ALUOp]
  const op = r
    ? aluName
    : i
      ? funct3 === 3
        ? 'sltiu'
        : aluName + 'i'
      : load
        ? ['lb', 'lh', 'lw', '', 'lbu', 'lhu'][funct3]
        : store
          ? ['sb', 'sh', 'sw'][funct3]
          : branch
            ? ['beq', 'bne', '', '', 'blt', 'bge', 'bltu', 'bgeu'][funct3]
            : lui
              ? 'lui'
              : auipc
                ? 'auipc'
                : jal
                  ? 'jal'
                  : jalr
                    ? 'jalr'
                    : opcode === 15
                      ? 'fence'
                      : word === 0x73
                        ? 'ecall'
                        : word === 0x100073
                          ? 'ebreak'
                          : ''
  if (!op) throw Error('Unexpected RV32I reference word ' + word.toString(16))
  const control = {
    RegWrite: bit(r || i || load || lui || auipc || jal || jalr),
    ALUSrc: bit(i || load || store || lui || auipc || jal || jalr),
    ASel: lui ? 2 : auipc || jal ? 1 : 0,
    ALUOp,
    MemRead: bit(load),
    MemWrite: bit(store),
    MemToReg: load ? 1 : jal || jalr ? 2 : 0,
    Branch: bit(branch),
    PCSrc: jal ? 1 : jalr ? 2 : 0,
  }
  // Reconstruct the signed displacement by concatenating the encoded fields arithmetically.
  let immediate = 0
  if (shift) immediate = rs2
  else if (i || load || jalr) immediate = signed(field(31, 20), 12)
  else if (store) immediate = signed(funct7 * 32 + rd, 12)
  else if (lui || auipc) immediate = field(31, 12) * 4096
  else if (branch)
    immediate = signed(field(31, 31) * 2048 + field(7, 7) * 1024 + field(30, 25) * 16 + field(11, 8), 12) * 2
  else if (jal)
    immediate =
      signed(field(31, 31) * 524288 + field(19, 12) * 2048 + field(20, 20) * 1024 + field(30, 21), 20) * 2
  const imm = u(immediate),
    left = regs[rs1],
    right = regs[rs2]
  const a = lui ? 0 : jal || auipc ? pc : left,
    b = control.ALUSrc ? imm : right
  const shiftBy = b % 32
  // Explicit signed/unsigned arithmetic keeps this independent of the SystemVerilog evaluator.
  const result = u(
    [
      a + b,
      a * 2 ** shiftBy,
      bit(signed(a, 32) < signed(b, 32)),
      bit(a < b),
      a ^ b,
      Math.floor(a / 2 ** shiftBy),
      a | b,
      a & b,
      a - b,
      Math.floor(signed(a, 32) / 2 ** shiftBy),
    ][ALUOp],
  )
  const match = bit(
    [
      left === right,
      left !== right,
      false,
      false,
      signed(left, 32) < signed(right, 32),
      signed(left, 32) >= signed(right, 32),
      left < right,
      left >= right,
    ][funct3],
  )
  const link = u(pc + 4),
    nextPC = jalr ? result - (result % 2) : jal || (branch && match) ? u(pc + immediate) : link
  const size = [1, 2, 4, 0, 1, 2][funct3]
  let raw = 0
  if (load) for (let j = 0; j < size; j++) raw += (mem[u(result + j)] ?? 0) * 256 ** j
  const loaded = load && funct3 < 4 ? u(signed(raw, size * 8)) : raw
  const value = load ? loaded : jal || jalr ? link : result
  const trace: Record<string, Ports> = {
    pc: block({}, { pc }),
    fetch: block({ addr: pc }, { word }),
    decode: block({ word }, { opcode, funct3, funct7, rs1, rs2, rd }),
    imm: block({ word }, { imm }),
    control: block({ opcode, funct3, funct7 }, control),
    regs: block({ r1: rs1, r2: rs2 }, { rs1: left, rs2: right }),
    muxA: block({ rs1: left, pc, ASel: control.ASel }, { y: a }),
    muxB: block({ a: right, b: imm, sel: control.ALUSrc }, { y: b }),
    branch: block({ rs1: left, rs2: right, funct3 }, { match }),
    alu: block({ a, b, ALUOp }, { result }),
    mem: block(
      { addr: result, store: right, funct3, MemRead: bit(load), MemWrite: bit(store) },
      { load: loaded },
    ),
    next: block({ pc, imm, result, Branch: bit(branch), match, PCSrc: control.PCSrc }, { nextPC, link }),
    wb: block({ result, load: loaded, link, MemToReg: control.MemToReg }, { value }),
    clock: block({ rd, RegWrite: control.RegWrite, value, nextPC }, {}),
  }
  return { op, trace }
}
