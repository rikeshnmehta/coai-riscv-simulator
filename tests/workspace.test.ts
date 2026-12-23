import { beforeEach, it, expect } from 'vitest'
import { useSim } from '../src/store'
import { labs } from '../src/challenges'
const state = useSim.getState
beforeEach(() => state().load(labs[0]))
it('undoes full instructions, individual waves and a write after a partial cycle', () => {
  state().edit('li a0, 42\nsw a0, 0(zero)')
  state().build()
  state().advance(false)
  const first = state().machine
  state().advance(true)
  const wave = state().machine
  expect(wave.wave).toBe(1)
  state().advance(false)
  expect(state().machine.dmem.read(0, 4).data).toBe(42)
  state().back()
  expect(state().machine).toBe(wave)
  expect(state().machine.dmem.read(0, 4).data).toBe(0)
  state().back()
  expect(state().machine).toBe(first)
  state().back()
  expect(state().machine.regs[10]).toBe(0)
})
it('does not execute stale or invalid assembly and preserves design on reset', () => {
  state().load(labs[1])
  state().edit('bad')
  state().advance(false)
  expect(state().machine.cycles).toBe(0)
  state().build()
  expect(state().machine.halt).toBeTruthy()
  state().reset()
  expect(state().hardware).toBe(labs[1].hardware)
})
it('stops Run at the educational trap and restarts from the same image', () => {
  state().edit('ecall')
  state().build()
  useSim.setState({ running: true })
  state().advance(false)
  expect(state().running).toBe(false)
  expect(state().machine.halt).toBe('ECALL')
  state().reset()
  expect(state().machine.halt).toBeUndefined()
  expect(state().history.length).toBe(0)
})
