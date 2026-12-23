import { expect, it, describe } from 'vitest'
import { assemble, DATA } from '../src/assembler'
import { decode, isa } from '../src/isa'
import { initial, step, microStep, processor } from '../src/engine'
import { schedule } from '../src/engine/graph'
import { parts, standard, template } from '../src/engine/hardware'
import { demo, labs } from '../src/challenges'
const cpu = processor()
function run(src: string, net = cpu) {
  const program = assemble(src)
  expect(program.errors).toEqual([])
  let state = initial(program)
  while (!state.halt && state.cycles < 100) state = step(state, net)
  expect(state.cycles).toBeLessThan(100)
  return state
}
describe('RV32I', () => {
  it.each([
    ['add x1,x2,x3', 0x003100b3],
    ['addi a0,zero,-1', 0xfff00513],
    ['srai t1,t0,31', 0x41f2d313],
    ['sw x5,12(x1)', 0x0050a623],
    ['beq x0,x0,-4', 0xfe000ee3],
    ['jal x1,-4', 0xffdff0ef],
    ['lui a0,0xabcde', 0xabcde537],
    ['ecall', 0x73],
    ['ebreak', 0x100073],
    ['fence', 0x0ff0000f],
  ] as const)('encodes %s', (src, word) => expect(assemble(src).text.get(0)?.word).toBe(word))
  it.each(isa.specs)('round trips $name', (s) => {
    const operands = {
      R: 'x1,x2,x3',
      I: 'x1,x2,-4',
      S: 'x1,-4(x2)',
      H: 'x1,x2,31',
      B: 'x1,x2,-4096',
      J: 'x1,-1048576',
      N: '',
      U: 'x1,123',
    }
    const word = assemble(s.name + ' ' + operands[s.format]).text.get(0)!.word
    expect(decode(word).spec).toBe(s)
  })
  it('reports multiple source lines', () => {
    expect(
      assemble('addi x3,x32,1\nfoo x1\nj missing\nslli x3,x4,32\nbeq x0,x0,3').errors.map((e) => e.line),
    ).toEqual([1, 2, 3, 4, 5])
  })
  it('handles forward data, backwards branches, pseudo expansion and x0', () => {
    const s = run('li zero,2\n' + demo)
    expect(s.dmem.read(DATA, 4).data).toBe(15)
    expect(s.regs[10]).toBe(15)
    expect(s.regs[0]).toBe(0)
    expect(s.halt).toBe('EBREAK')
  })
  it.each([
    ['add', 1],
    ['sub', 0xfffffffb],
    ['and', 2],
    ['or', 0xffffffff],
    ['xor', 0xfffffffd],
    ['sll', 0xfffffff0],
    ['srl', 0x1fffffff],
    ['sra', 0xffffffff],
    ['slt', 1],
    ['sltu', 0],
  ] as const)('runs %s', (op, value) => {
    const s = run(`li t0,-2\nli t1,3\n${op} a0,t0,t1`)
    expect(s.regs[10]).toBe(value)
  })
  it.each([
    ['addi', 1],
    ['andi', 2],
    ['ori', 0xffffffff],
    ['xori', 0xfffffffd],
    ['slli', 0xfffffff0],
    ['srli', 0x1fffffff],
    ['srai', 0xffffffff],
    ['slti', 1],
    ['sltiu', 0],
  ] as const)('runs %s', (op, value) => {
    expect(run(`li t0,-2\n${op} a0,t0,3`).regs[10]).toBe(value)
  })
  it.each([
    ['blt', 1],
    ['bge', 0],
    ['bltu', 0],
    ['bgeu', 1],
    ['beq', 0],
    ['bne', 1],
  ] as const)('compares with %s', (op, taken) => {
    expect(run(`li t0,-1\n${op} t0,zero,end\nli a0,1\nend: nop`).regs[10]).toBe(1 - taken)
  })
  it('wraps large literals, links, returns and clears JALR bit 0', () => {
    const s = run('li t0,0x80000800\njal ra,fn\nj end\nfn: mv a0,ra\naddi ra,ra,1\nret\nend: auipc a1,1')
    expect(s.regs[5]).toBe(0x80000800)
    expect(s.regs.slice(10, 12)).toEqual([12, 4124])
  })
  it('reads and writes little-endian signed and unsigned bytes and halves', () => {
    const s = run(
      `.data\nv: .word 0x123480fe\n.text\nla t0,v\nlb a0,0(t0)\nlbu a1,0(t0)\nlh a2,0(t0)\nlhu a3,0(t0)\nsb a1,2(t0)\nsh a2,0(t0)\nlw a4,0(t0)`,
    )
    expect(s.regs.slice(10, 15)).toEqual([0xfffffffe, 254, 0xffff80fe, 0x80fe, 0x12fe80fe])
  })
})
describe('graph', () => {
  it('commits only on the last wave and preserves earlier snapshots', () => {
    const start = initial(assemble('li t0,9\nsw t0,4(zero)'))
    let s = start
    for (let i = 1; i < cpu.waves.length; i++) {
      s = microStep(s, cpu)
      expect(s.regs[5]).toBe(0)
      expect(s.pc).toBe(0)
      expect(Object.keys(s.trace)).toHaveLength(cpu.waves.slice(0, i).flat().length)
    }
    const edge = step(s, cpu)
    expect(edge.changed).toEqual([5, -1])
    expect(step(edge, cpu).dmem.read(4, 4).data).toBe(9)
    expect(edge.dmem.read(4, 4).data).toBe(0)
    expect(start.regs[5]).toBe(0)
  })
  it('uses wrong but valid student HDL and honors inserted wiring', () => {
    const bad = processor({ edits: { muxB: template('muxB', 'assign y = a;') } })
    expect(run('li a0,9', bad).regs[10]).toBe(0)
    const inserted = processor({
      edits: { ...labs[1].hardware.edits, custom: parts.muxB.source },
      wire: standard,
    })
    expect(run(labs[1].program, inserted).regs[11]).toBe(14)
    const swapped = processor({
      edits: { custom: parts.muxB.source },
      wire: { ...standard, a: standard.b, b: standard.a },
    })
    expect(run('li a0,9', swapped).regs[10]).toBe(0)
    expect(run(labs[2].program, processor(labs[2].hardware)).regs[10]).toBe(0)
    expect(run(labs[2].program).regs[10]).toBe(7)
  })
  it('rejects a combinational loop', () => {
    expect(() =>
      schedule([{ id: 'a', title: 'A', inputs: { i: 1 }, outputs: { o: 1 }, read: () => ({ o: 0 }) }], {
        'a.i': 'a.o',
      }),
    ).toThrow(/loop/)
  })
})

describe('architectural boundaries', () => {
  it('retains the offending target on a bad jump without committing a link', () => {
    const s = run('jal ra, 2')
    expect(s.halt).toBe('Misaligned instruction address')
    expect(s.trace.next.outputs.nextPC).toBe(2)
    expect(s.pc).toBe(0)
    expect(s.regs[1]).toBe(0)
  })
  it('follows a faulty PC circuit even if it skips an instruction', () => {
    const bad = processor({
      edits: { next: template('next', 'assign link = pc + 4; assign nextPC = pc + 8;') },
    })
    const s = run('li a0,4\nli a0,5\nebreak', bad)
    expect(s.cycles).toBe(2)
    expect(s.regs[10]).toBe(4)
    expect(s.halt).toBe('EBREAK')
  })
  it('can suppress a store with a faulty controller', () => {
    const bad = processor({
      edits: { control: template('control', 'assign ALUSrc = 1; assign RegWrite = 1;') },
    })
    const source = 'li a0,42\nsw a0,0(zero)'
    expect(run(source).dmem.read(0, 4).data).toBe(42)
    expect(run(source, bad).dmem.read(0, 4).data).toBe(0)
  })
  it('tracks data labels, alignment, string contents and the two words of la', () => {
    const program = assemble('.data\ns: .asciz "A#B"\n.align 3\nv: .word s\n.text\nla t0,v')
    expect(program.errors).toEqual([])
    expect([...program.data.values()]).toEqual([65, 35, 66, 0, 0, 16, 0, 0])
    expect([...program.text.values()].map((i) => i.line)).toEqual([6, 6])
    expect(step(step(initial(program), cpu), cpu).regs[5]).toBe(DATA + 8)
  })
})
