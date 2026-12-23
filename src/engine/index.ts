import type { Program } from '../assembler'
import { decode } from '../isa'
import { evaluator, type Signals } from '../hdl'
import { parts, type Hardware, type Part, muxPorts } from './hardware'
import { schedule, propagate, type Module, type Trace, type Netlist } from './graph'
import { Memory, codeMemory, type MemoryInterface, type Width } from './memory'

export type Machine = {
  program: Program
  pc: number
  regs: readonly number[]
  imem: MemoryInterface
  dmem: MemoryInterface
  cycles: number
  wave: number
  trace: Trace
  halt?: string
  changed: number[]
  store?: number
}
export function initial(
  program: Program,
  imem = codeMemory(program) as MemoryInterface,
  dmem = new Memory(program.data) as MemoryInterface,
): Machine {
  return {
    program,
    pc: 0,
    regs: Array(32).fill(0),
    imem,
    dmem,
    cycles: 0,
    wave: 0,
    trace: {},
    changed: [],
    halt: program.errors.length ? 'Fix assembly errors' : undefined,
  }
}
const width = (f3: number): Width => [1, 2, 4, 4][f3 & 3] as Width
const titles = {
  control: 'Control unit',
  muxA: 'Mux A',
  muxB: 'Mux B',
  alu: 'ALU',
  branch: 'Comparator',
  next: 'Next PC',
  wb: 'Writeback',
  custom: 'Custom mux',
}
export function processor({ edits, wire }: Hardware = { edits: {} }) {
  const nodes: Module<Machine>[] = [],
    links: Record<string, string> = {}
  function add(
    id: string,
    title: string,
    inputs: Signals,
    outputs: Signals,
    connections: Record<string, string>,
    read: Module<Machine>['read'],
  ) {
    for (const [port, net] of Object.entries(connections)) links[id + '.' + port] = net
    nodes.push({ id, title, inputs, outputs, read })
  }
  function editable(id: Part | 'custom', connections: Record<string, string>) {
    const part = id === 'custom' ? parts.muxB : parts[id]
    const source = edits[id]
    const circuit = source !== undefined ? evaluator.compile(source) : part.circuit
    const { inputs, outputs } = id === 'custom' ? muxPorts : part.ports
    add(id, titles[id], inputs, outputs, connections, (i) => circuit.evaluate(i))
  }
  add('pc', 'PC', {}, { pc: 32 }, {}, (_, s) => ({ pc: s.pc }))
  add('fetch', 'Instruction memory', { addr: 32 }, { word: 32 }, { addr: 'pc.pc' }, ({ addr }, s) => ({
    word: s.imem.read(addr, 4).data,
  }))
  add(
    'decode',
    'Decode',
    { word: 32 },
    { opcode: 7, funct3: 3, funct7: 7, rs1: 5, rs2: 5, rd: 5 },
    { word: 'fetch.word' },
    ({ word }) => {
      const { opcode, funct3, funct7, rs1, rs2, rd } = decode(word)
      return { opcode, funct3, funct7, rs1, rs2, rd }
    },
  )
  editable('control', { opcode: 'decode.opcode', funct3: 'decode.funct3', funct7: 'decode.funct7' })
  add(
    'regs',
    'Register file',
    { r1: 5, r2: 5 },
    { rs1: 32, rs2: 32 },
    { r1: 'decode.rs1', r2: 'decode.rs2' },
    ({ r1, r2 }, s) => ({ rs1: s.regs[r1], rs2: s.regs[r2] }),
  )
  add('imm', 'ImmGen', { word: 32 }, { imm: 32 }, { word: 'fetch.word' }, ({ word }) => ({
    imm: decode(word).imm,
  }))
  editable('muxA', { rs1: 'regs.rs1', pc: 'pc.pc', ASel: 'control.ASel' })
  editable('muxB', { a: 'regs.rs2', b: 'imm.imm', sel: 'control.ALUSrc' })
  editable('branch', { rs1: 'regs.rs1', rs2: 'regs.rs2', funct3: 'decode.funct3' })
  editable('alu', { a: 'muxA.y', b: 'muxB.y', ALUOp: 'control.ALUOp' })
  add(
    'mem',
    'Data memory',
    { addr: 32, store: 32, funct3: 3, MemRead: 1, MemWrite: 1 },
    { load: 32 },
    {
      addr: 'alu.result',
      store: 'regs.rs2',
      funct3: 'decode.funct3',
      MemRead: 'control.MemRead',
      MemWrite: 'control.MemWrite',
    },
    ({ addr, MemRead, funct3 }, s) => ({
      load: MemRead ? s.dmem.read(addr, width(funct3), !(funct3 & 4)).data : 0,
    }),
  )
  editable('next', {
    pc: 'pc.pc',
    imm: 'imm.imm',
    result: 'alu.result',
    Branch: 'control.Branch',
    match: 'branch.match',
    PCSrc: 'control.PCSrc',
  })
  editable('wb', { result: 'alu.result', load: 'mem.load', link: 'next.link', MemToReg: 'control.MemToReg' })
  add(
    'clock',
    'Clock edge',
    { rd: 5, RegWrite: 1, value: 32, nextPC: 32 },
    {},
    { rd: 'decode.rd', RegWrite: 'control.RegWrite', value: 'wb.value', nextPC: 'next.nextPC' },
    () => ({}),
  )
  if (wire) {
    editable('custom', { a: wire.a, b: wire.b, sel: wire.sel })
    links[wire.destination] = 'custom.y'
  }
  return schedule(nodes, links)
}
export type Processor = Netlist<Machine>
export function commit(s: Machine): Machine {
  const { trace, program } = s
  const { rd, RegWrite, value, nextPC } = trace.clock.inputs
  const { addr, store, funct3, MemWrite } = trace.mem.inputs
  const { spec } = decode(trace.fetch.outputs.word)
  if (nextPC % 4) return { ...s, halt: 'Misaligned instruction address' }
  const regs = [...s.regs],
    changed: number[] = []
  if (RegWrite && rd !== 0) {
    if (regs[rd] !== value) changed.push(rd)
    regs[rd] = value
  }
  if (nextPC !== s.pc) changed.push(-1)
  const dmem = MemWrite ? s.dmem.write(addr, width(funct3), store).memory : s.dmem
  const halt = spec.stop
    ? spec.name.toUpperCase()
    : program.text.has(nextPC)
      ? undefined
      : nextPC === program.text.size * 4
        ? 'Program complete'
        : 'PC outside instruction memory'
  return {
    ...s,
    cycles: s.cycles + 1,
    pc: nextPC,
    regs,
    dmem,
    store: MemWrite ? addr : undefined,
    changed,
    halt,
  }
}
export function microStep(s: Machine, net: Processor): Machine {
  if (s.halt) return s
  const wave = s.wave % net.waves.length
  const trace = propagate(net, wave, wave ? s.trace : {}, s)
  const next = { ...s, trace, wave: wave + 1, changed: [], store: undefined }
  return next.wave === net.waves.length ? commit(next) : next
}
export function step(s: Machine, net: Processor) {
  if (s.halt) return s
  let next = s
  do {
    next = microStep(next, net)
  } while (next.wave !== net.waves.length && !next.halt)
  return next
}
export function waveName(net: Processor, wave: number) {
  return net.waves[wave - 1]?.map((n) => n.title).join(' · ') ?? 'Ready'
}
