import { controls, isa, type Spec } from '../isa'
import { evaluator, type Ports, type Signals } from '../hdl'

export function header(name: string, { inputs, outputs }: Ports) {
  const decl = (dir: string, ports: Signals) =>
    Object.entries(ports).map(([name, w]) => `  ${dir} logic ${w === 1 ? '' : `[${w - 1}:0] `}${name}`)
  return `module ${name}(\n${[...decl('input', inputs), ...decl('output', outputs)].join(',\n')}\n);`
}
const bin = (v: number | undefined, w: number) =>
  v === undefined ? '?'.repeat(w) : v.toString(2).padStart(w, '0')
const ctrlNames = Object.keys(controls)
const ctrlWidth = Object.values(controls).reduce((a, b) => a + b)
export function controlRow(s: Spec) {
  const pattern = bin(s.opcode, 7) + bin(s.f3, 3) + bin(s.f7, 7)
  const value = ctrlNames
    .map((k) => bin(s.control[k as keyof typeof controls], controls[k as keyof typeof controls]))
    .join('_')
  return { pattern, value }
}
const bundle = `{${ctrlNames.join(', ')}}`
const cases = [...new Map(isa.specs.map((s) => [controlRow(s).pattern, s])).values()]
  .map((s) => {
    const { pattern, value } = controlRow(s)
    return `    17'b${pattern}: ${bundle} = ${ctrlWidth}'b${value}; // ${s.name}`
  })
  .join('\n')
export const controlStarter = `always_comb begin
  ${bundle} = '0;
  // TODO: drive every control output for each instruction.
  casez ({opcode, funct3, funct7})
    default: ${bundle} = '0;
  endcase
end`
export const muxStarter = `// TODO: select a when sel is 0 and b when sel is 1.
assign y = 32'h0;`
export const muxPorts = { inputs: { a: 32, b: 32, sel: 1 }, outputs: { y: 32 } }
const hardware = (name: string, ports: Ports, body: string, description: string) => {
  const source = `${header(name, ports)}\n\n${body}\nendmodule`
  return { name, ports, description, source, circuit: evaluator.compile(source) }
}
export const parts = {
  control: hardware(
    'Control',
    { inputs: { opcode: 7, funct3: 3, funct7: 7 }, outputs: controls },
    `always_comb begin
  casez ({opcode, funct3, funct7})
${cases}
    default: ${bundle} = '0;
  endcase
end`,
    'Decodes the opcode and function fields into mux selects, write enables and ALU operation.',
  ),
  muxA: hardware(
    'OperandA',
    { inputs: { rs1: 32, pc: 32, ASel: 2 }, outputs: { y: 32 } },
    'assign y = ASel == 1 ? pc : ASel == 2 ? 0 : rs1;',
    'Select register data, the current PC or zero as the first ALU input.',
  ),
  muxB: hardware(
    'OperandB',
    muxPorts,
    'assign y = sel ? b : a;',
    'ALUSrc selects between the second register and the decoded immediate.',
  ),
  alu: hardware(
    'ALU',
    { inputs: { a: 32, b: 32, ALUOp: 4 }, outputs: { result: 32 } },
    `always_comb begin
  case (ALUOp)
    0: result = a + b;
    1: result = a << b[4:0];
    2: result = $signed(a) < $signed(b);
    3: result = a < b;
    4: result = a ^ b;
    5: result = a >> b[4:0];
    6: result = a | b;
    7: result = a & b;
    8: result = a - b;
    9: result = $signed(a) >>> b[4:0];
    default: result = 0;
  endcase
end`,
    'Computes a 32-bit result. Shifts use the low five bits of operand B.',
  ),
  branch: hardware(
    'Comparator',
    { inputs: { rs1: 32, rs2: 32, funct3: 3 }, outputs: { match: 1 } },
    `always_comb begin
  case (funct3)
    0: match = rs1 == rs2;
    1: match = rs1 != rs2;
    4: match = $signed(rs1) < $signed(rs2);
    5: match = $signed(rs1) >= $signed(rs2);
    6: match = rs1 < rs2;
    7: match = rs1 >= rs2;
    default: match = 0;
  endcase
end`,
    'Tests the branch condition on the two register values. Only Branch enables a conditional redirect.',
  ),
  next: hardware(
    'NextPC',
    {
      inputs: { pc: 32, imm: 32, result: 32, Branch: 1, match: 1, PCSrc: 2 },
      outputs: { nextPC: 32, link: 32 },
    },
    `assign link = pc + 4;
assign nextPC = PCSrc == 2 ? (result & 32'hfffffffe) :
                (PCSrc == 1 || (Branch && match)) ? pc + imm : link;`,
    'Choose PC + 4, a PC-relative target or a register-indirect jump with bit zero cleared.',
  ),
  wb: hardware(
    'Writeback',
    { inputs: { result: 32, load: 32, link: 32, MemToReg: 2 }, outputs: { value: 32 } },
    'assign value = MemToReg == 1 ? load : MemToReg == 2 ? link : result;',
    'Select the ALU output, memory value or link address to send to the register file.',
  ),
}
export type Part = keyof typeof parts
export type Wiring = { a: string; b: string; sel: string; destination: string }
export const destinations = ['alu.b', 'alu.a', 'mem.store', 'wb.result', 'next.result']
export const sources = ['regs.rs1', 'regs.rs2', 'imm.imm', 'pc.pc', 'fetch.word', 'muxA.y', 'muxB.y']
export const selects = [
  'control.ALUSrc',
  'control.MemRead',
  'control.MemWrite',
  'control.RegWrite',
  'control.Branch',
  'branch.match',
]
export const standard: Wiring = { a: 'regs.rs2', b: 'imm.imm', sel: 'control.ALUSrc', destination: 'alu.b' }
export type Hardware = { edits: Partial<Record<Part | 'custom', string>>; wire?: Wiring }
export function template(part: Part, body: string) {
  const p = parts[part]
  return `${header(p.name, p.ports)}\n\n${body}\nendmodule`
}
export const customTemplate = `${header('CustomMux', muxPorts)}\n\n${muxStarter}\nendmodule`
