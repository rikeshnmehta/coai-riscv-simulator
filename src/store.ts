import { create } from 'zustand'
import { assemble } from './assembler'
import { labs, type Lab } from './challenges'
import { initial, microStep, processor, step, type Machine, type Processor } from './engine'
import type { Hardware } from './engine/hardware'

export const formats = ['Hex', 'Signed dec', 'Unsigned dec', 'Binary'] as const
export type Format = (typeof formats)[number]
export function format(v: number, mode: Format, width = 32, compact = false) {
  if (mode === 'Hex')
    return (
      '0x' +
      (v >>> 0)
        .toString(16)
        .toUpperCase()
        .padStart(compact ? 1 : Math.ceil(width / 4), '0')
    )
  if (mode === 'Binary') return (v >>> 0).toString(2).padStart(compact ? 1 : width, '0')
  if (mode === 'Signed dec' && width === 32) return String(v | 0)
  return String(v >>> 0)
}
type Workspace = {
  lab: Lab
  source: string
  assembled: string
  cpu: Processor
  hardware: Hardware
  machine: Machine
  history: Machine[]
  running: boolean
  format: Format
  edit: (source: string) => void
  load: (lab: Lab) => void
  apply: (hardware: Hardware) => void
  build: () => void
  reset: () => void
  advance: (singleWave: boolean) => void
  back: () => void
}
function setup(lab: Lab) {
  return {
    lab,
    source: lab.program,
    assembled: lab.program,
    hardware: lab.hardware,
    cpu: processor(lab.hardware),
    machine: initial(assemble(lab.program)),
    history: [],
    running: false,
  }
}
export const useSim = create<Workspace>((set) => ({
  ...setup(labs[0]),
  format: 'Hex',
  load: (lab) => set(setup(lab)),
  edit: (source) => set({ source, running: false }),
  apply: (hardware) =>
    set((s) => ({
      hardware,
      cpu: processor(hardware),
      machine: initial(s.machine.program),
      running: false,
      history: [],
    })),
  build: () =>
    set((s) => ({ assembled: s.source, machine: initial(assemble(s.source)), running: false, history: [] })),
  reset: () => set((s) => ({ machine: initial(s.machine.program), running: false, history: [] })),
  advance: (singleWave) =>
    set((s) => {
      if (s.machine.halt || s.source !== s.assembled) return { running: false }
      const machine = (singleWave ? microStep : step)(s.machine, s.cpu)
      return { machine, running: s.running && !machine.halt, history: [...s.history.slice(-999), s.machine] }
    }),
  back: () =>
    set((s) => ({ running: false, history: s.history.slice(0, -1), machine: s.history.at(-1) ?? s.machine })),
}))
