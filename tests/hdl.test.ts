import { expect, it } from 'vitest'
import { evaluator, testbench } from '../src/hdl'
import { parts } from '../src/engine/hardware'
import { labs } from '../src/challenges'
for (const lab of labs.slice(1)) {
  const k = lab.target!
  it(`checks every reference vector and detects the starter for ${k}`, () => {
    const all = testbench(parts[k].circuit, lab.vectors)
    expect(all.filter((v) => !v.pass)).toEqual([])
    expect(testbench(evaluator.compile(lab.hardware.edits[k]!), lab.vectors).some((v) => !v.pass)).toBe(true)
  })
}
it('supports internal nets, if, casez, concatenation, slicing and non-source-order assigns', () => {
  const circuit = evaluator.compile(`module m(input logic [7:0] a,b, output logic [7:0] y);
 logic [7:0] t;
 assign y = t ^ 8'hff;
 always_comb begin
   if (a[7] && b != 0) t = {a[3:0],b[7:4]};
   else casez (a)
     8'b01??????: t = b + 1;
     default: t = 0;
   endcase
 end
 endmodule`)
  expect(circuit.evaluate({ a: 0x8f, b: 0x32 }).y).toBe(12)
  expect(circuit.evaluate({ a: 0x40, b: 1 }).y).toBe(253)
  expect(circuit.evaluate({ a: 0, b: 0 }).y).toBe(255)
})
it('locates syntax errors without running host code', () => {
  expect(() => evaluator.compile('module m(output y);\nassign y = ;\nendmodule')).toThrow(
    expect.objectContaining({ line: 2 }),
  )
  expect(() => evaluator.compile('module m(); alert(1); endmodule')).toThrow()
})
