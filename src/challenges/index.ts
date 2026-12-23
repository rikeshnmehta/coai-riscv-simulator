import { controlStarter, muxStarter, template, type Hardware, type Part } from '../engine/hardware'
import { type Vector } from '../hdl'
import { isa } from '../isa'
export const demo = `# Sum the integers 1 to 5
.text
    li    t0, 5
    li    t1, 0

loop:
    add   t1, t1, t0
    addi  t0, t0, -1
    bne   t0, zero, loop

# Save and reload the sum
    la    t2, total
    sw    t1, 0(t2)
    lw    a0, 0(t2)
    ebreak

.data
total: .word 0`
export const muxVectors: Vector[] = [
  [0, 4, 10],
  [1, 4, 10],
  [0, 0xffffffff, 0],
  [1, 0, 0x80000000],
  [0, 123, 123],
  [1, 42, 0],
].map(([sel, a, b], i) => ({
  name: `Case ${i + 1} · sel = ${sel}`,
  inputs: { a, b, sel },
  expected: { y: sel ? b : a },
}))
export const controlVectors: Vector[] = isa.specs.map((s) => ({
  name: s.name.toUpperCase(),
  inputs: { opcode: s.opcode, funct3: s.f3 ?? (s.format === 'U' ? 7 : 0), funct7: s.f7 ?? 127 },
  expected: { ...s.control },
}))
export type Lab = {
  id: string
  name: string
  program: string
  target?: Part
  hardware: Hardware
  docs: string
  vectors: Vector[]
}
export const labs: Lab[] = [
  { id: 'free', name: 'Free exploration', program: demo, hardware: { edits: {} }, docs: '', vectors: [] },
  {
    id: 'mux',
    name: '01 · Operand mux',
    target: 'muxB',
    hardware: { edits: { muxB: template('muxB', muxStarter) } },
    program: `# Lab 01 · Operand mux
# Expect t0 = 7 and t1 = 3
    addi  t0, zero, 7
    addi  t1, zero, 3

# Expect a0 = 10 and a1 = 14
    add   a0, t0, t1
    addi  a1, a0, 4
    ebreak`,
    docs: `Implement the 32-bit Mux B. When sel is 0, route a (rs2) to y. When sel is 1, route b (the immediate) to y. Use assign or always_comb.
Try reversing the inputs first. Run the tests, apply your design and micro-step ADDI. Follow the incorrect y into the ALU. Then repair it and check that a1 reaches 14.
Alternatively, use Add module and wire a custom mux to alu.b. Choose regs.rs2, imm.imm and control.ALUSrc.`,
    vectors: muxVectors,
  },
  {
    id: 'control',
    name: '02 · Control unit',
    target: 'control',
    hardware: { edits: { control: template('control', controlStarter) } },
    program: `# Lab 02 · Control unit
    li    t0, 12
    li    t1, 5
    sub   t2, t0, t1
    sw    t2, 0(zero)
    lw    a0, 0(zero)
    beq   a0, t2, done
    addi  a0, zero, -1
done:
    ebreak`,
    docs: `Implement a combinational RV32I controller. Start with safe defaults, then match {opcode, funct3, funct7} using casez. Use ? for unused bits. Use blocking assignments and no clock.
RegWrite enables rd. ALUSrc selects the immediate. ASel selects rs1 (0), PC (1) or zero (2). MemRead and MemWrite enable memory. MemToReg selects ALU (0), load (1) or PC + 4 (2). Branch enables the comparator. PCSrc selects normal (0), JAL (1) or JALR (2).
ALUOp codes 0–9 are ADD, SLL, SLT, SLTU, XOR, SRL, OR, AND, SUB and SRA in order. Use ADD for address generation. Leave unused controls zero. Check the test vectors for the exact convention.
Trace SUB, SW, LW and BEQ. The branch should skip the last ADDI and leave a0 at 7.`,
    vectors: controlVectors,
  },
]
