import { aluOps, decode } from '../isa'
import type { Trace } from './graph'
import { parts, type Part } from './hardware'
export function explain(id: string, trace: Trace, fmt: (v: number) => string) {
  const node = trace[id]
  if (!node) return 'Waiting for the previous wave. Step forward to propagate the remaining inputs.'
  const { inputs: i, outputs: o } = node
  const name = trace.fetch ? decode(trace.fetch.outputs.word).spec.name.toUpperCase() : ''
  const f = fmt
  const why: Record<string, () => string> = {
    pc: () => `The PC sends address ${f(o.pc)} to instruction memory. It changes only on the clock edge.`,
    fetch: () => `Reading four bytes at ${f(i.addr)} gives ${f(o.word)}, the encoding of ${name}.`,
    decode: () =>
      `${name} uses opcode ${f(o.opcode)}. The raw rs1, rs2 and rd fields are x${o.rs1}, x${o.rs2} and x${o.rd}. Some formats reuse these bits for the immediate.`,
    control: () =>
      `For ${name}, RegWrite = ${o.RegWrite} ${o.RegWrite ? 'enables' : 'disables'} register writeback. ALUSrc = ${o.ALUSrc} requests ${o.ALUSrc ? 'the immediate' : 'the second register'}. Memory ${o.MemRead ? 'reads' : o.MemWrite ? 'writes' : 'is idle'}.`,
    regs: () =>
      `The register file reads x${i.r1} = ${f(o.rs1)} and x${i.r2} = ${f(o.rs2)} before the clock edge.`,
    imm: () => `The immediate generator rearranges the encoded bits for ${name}, producing ${f(o.imm)}.`,
    muxA: () =>
      `ASel = ${i.ASel} requests ${['rs1', 'the PC', 'zero'][i.ASel] ?? 'a reserved input'}. The actual first operand is ${f(o.y)}.`,
    muxB: () =>
      `Control ALUSrc = ${i.sel} selects ${i.sel ? 'ImmGen (b)' : 'rs2 (a)'}. With a = ${f(i.a)} and b = ${f(i.b)}, the module outputs ${f(o.y)}.${o.y !== (i.sel ? i.b : i.a) ? ' This differs from the selected input.' : ''}`,
    custom: () => `With sel = ${i.sel}, a = ${f(i.a)} and b = ${f(i.b)}, your module drives ${f(o.y)}.`,
    alu: () =>
      `ALUOp = ${i.ALUOp} requests ${aluOps[i.ALUOp]?.toUpperCase() ?? 'a reserved operation'} on ${f(i.a)} and ${f(i.b)}. The ALU produces ${f(o.result)}.`,
    branch: () =>
      `The comparison of ${f(i.rs1)} and ${f(i.rs2)} with funct3 = ${i.funct3} returns ${o.match}. ${trace.control?.outputs.Branch ? 'Branch is enabled.' : 'Branch is off, so this result is ignored.'}`,
    mem: () =>
      i.MemRead
        ? `A load at ${f(i.addr)} returned ${f(o.load)}.`
        : i.MemWrite
          ? `At the clock edge memory stores the low ${[8, 16, 32, 32][i.funct3 & 3]} bits of ${f(i.store)} at ${f(i.addr)}.`
          : 'Both memory enables are low. No access occurs.',
    next: () =>
      `PCSrc = ${i.PCSrc}, Branch = ${i.Branch} and match = ${i.match}. The next address is ${f(o.nextPC)}. Sequential execution would go to ${f(o.link)}.`,
    wb: () =>
      `MemToReg = ${i.MemToReg} requests ${['the ALU result', 'loaded data', 'PC + 4'][i.MemToReg] ?? 'a reserved input'}. The writeback bus carries ${f(o.value)}.`,
    clock: () =>
      `The PC receives ${f(i.nextPC)}. ${i.RegWrite && i.rd ? `x${i.rd} receives ${f(i.value)}.` : 'No writable register is enabled.'}`,
  }
  return why[id]?.() ?? parts[id as Part]?.description
}
