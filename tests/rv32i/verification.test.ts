import { deepStrictEqual as equal, strictEqual, ok } from 'node:assert'
import { writeFileSync, readdirSync } from 'node:fs'
import { afterAll, it, expect } from 'vitest'
import { assemble } from '../../src/assembler'
import { initial, microStep, processor, step, type Machine } from '../../src/engine'
import { standard, template } from '../../src/engine/hardware'
import { decode } from '../../src/isa'
import {
  examples,
  pseudos,
  required,
  waves,
  titles,
  start,
  advance,
  predict,
  type State,
} from './expectations'

const cpu = processor()
const replacement = processor({
  edits: { custom: template('muxB', 'always_comb begin if (sel) y = b; else y = a; end') },
  wire: standard,
})
const exportPath = process.env.RV32_TRACE_FILE
const reports: unknown[] = []
const branches = ['beq', 'bne', 'blt', 'bge', 'bltu', 'bgeu']
function verifyState(m: Machine, s: State) {
  strictEqual(m.pc, s.pc, 'PC')
  equal(m.regs, s.regs, 'All 32 registers')
  equal(
    Object.fromEntries(m.dmem.addresses().map((a) => [a, m.dmem.read(a, 1).data])),
    s.mem,
    'Data memory bytes and addresses',
  )
}
function coverage() {
  const counts: Record<string, number> = {}
  const seen = new Set<string>()
  const outcomes = new Set<string>()
  for (const e of examples) {
    const p = assemble(e.source)
    let pc = 0
    for (const delta of e.steps) {
      const { spec } = decode(e.words[pc / 4])
      counts[spec.name] = (counts[spec.name] ?? 0) + 1
      seen.add(p.text.get(pc)!.source.split(/\s+/)[0])
      if (branches.includes(spec.name))
        outcomes.add(spec.name + ':' + (delta.pc === pc + 4 ? 'fall' : 'taken'))
      pc = delta.pc
    }
  }
  return { counts, seen, outcomes }
}
it('covers every V1 mnemonic on an executed path, including both outcomes of each branch', () => {
  const { counts, seen, outcomes } = coverage()
  for (const name of [...required, ...pseudos, 'fence']) expect(seen.has(name), name).toBe(true)
  for (const name of [...required, 'fence']) expect(counts[name], name).toBeGreaterThan(0)
  for (const op of branches)
    for (const outcome of ['fall', 'taken']) expect(outcomes.has(op + ':' + outcome), op).toBe(true)
  equal(
    readdirSync('tests/rv32i/programs')
      .filter((f) => f.endsWith('.s'))
      .sort(),
    examples.map((e) => e.name + '.s'),
  )
})
it('uses the nine expected scheduling waves and every default module', () => {
  equal(
    cpu.waves.map((w) => w.map((n) => n.id).sort()),
    waves.map((w) => [...w].sort()),
  )
  equal(cpu.nodes.map((n) => n.id).sort(), Object.keys(titles).sort())
})
it.each(examples)('$name matches GNU code, reference execution, and all port values', (e) => {
  const program = assemble(e.source)
  expect(program.errors).toEqual([])
  expect([...program.text.values()].map((i) => i.word)).toEqual(e.words)
  let snapshot = start(e),
    m = initial(program),
    wired = initial(program)
  verifyState(m, snapshot)
  equal(
    m.imem.addresses(),
    Array.from({ length: e.words.length * 4 }, (_, i) => i),
  )
  e.words.forEach((word, i) => strictEqual(m.imem.read(i * 4, 4).data, word))
  const frames = []
  for (const [cycle, delta] of e.steps.entries()) {
    const before = m,
      after = advance(snapshot, delta),
      { pc } = snapshot
    const word = e.words[pc / 4],
      instruction = program.text.get(pc)!
    const { op, trace } = predict(word, snapshot)
    let wave = 0
    try {
      strictEqual(instruction.word, word)
      strictEqual(decode(word).spec.name, op)
      strictEqual(trace.next.outputs.nextPC, after.pc, 'PC reference model vs architectural fixture')
      const pending: typeof trace = {}
      for (const ids of waves) {
        wave++
        for (const id of ids) pending[id] = trace[id]
        m = microStep(m, cpu)
        const edge = wave === waves.length
        strictEqual(m.wave, wave)
        strictEqual(m.cycles, cycle + Number(edge))
        strictEqual(m.imem, before.imem, 'Instruction memory must remain unchanged')
        equal(m.trace, pending)
        // A correctly inserted lab mux must resolve in wave 5 and leave all other ports unchanged.
        wired = microStep(wired, replacement)
        const wiredTrace = wave < 5 ? pending : { ...pending, custom: trace.muxB }
        equal(wired.trace, wiredTrace)
        verifyState(wired, edge ? after : snapshot)
        strictEqual(wired.halt, m.halt)
        verifyState(m, edge ? after : snapshot)
        strictEqual(m.store, edge ? delta.write?.[0] : undefined)
        const changed = delta.reg ? [delta.reg[0]] : []
        if (after.pc !== pc) changed.push(-1)
        equal(m.changed, edge ? changed : [])
        strictEqual(m.halt, edge && cycle + 1 === e.steps.length ? e.halt : undefined)
      }
      verifyState(before, snapshot)
      equal(step(before, cpu), m, 'Step instruction and nine micro-steps disagree')
      if (exportPath)
        frames.push({ pc, op, line: instruction.line, source: instruction.source, word, trace, delta })
      snapshot = after
    } catch (cause) {
      throw Error(`${e.name}, instruction ${cycle + 1} PC=0x${pc.toString(16)}, ${op}, wave ${wave}`, {
        cause,
      })
    }
  }
  ok(m.halt)
  strictEqual(microStep(m, cpu), m)
  strictEqual(step(m, cpu), m)
  if (exportPath)
    reports.push({
      name: e.name,
      words: e.words,
      source: e.source,
      initial: start(e),
      final: snapshot,
      halt: e.halt,
      frames,
    })
})
afterAll(() => {
  if (exportPath && reports.length === examples.length) {
    writeFileSync(exportPath, JSON.stringify({ waves, titles, required, pseudos, reports, wires: cpu.wires }))
  }
})
