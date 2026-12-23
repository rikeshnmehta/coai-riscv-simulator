import type { Program } from '../assembler'
import { sign } from '../isa'
export type Access = { data: number; latency: number; hit: boolean | null }
export type Width = 1 | 2 | 4
export interface MemoryInterface {
  read(address: number, width: Width, signed?: boolean): Access
  write(address: number, width: Width, value: number): Access & { memory: MemoryInterface }
  addresses(): number[]
}
export class Memory implements MemoryInterface {
  constructor(private readonly bytes: ReadonlyMap<number, number> = new Map()) {}
  addresses() {
    return [...this.bytes.keys()]
  }
  read(address: number, width: Width, signed = false): Access {
    let n = 0
    for (let i = 0; i < width; i++) n |= (this.bytes.get((address + i) >>> 0) ?? 0) << (8 * i)
    return { data: (signed ? sign(n, width * 8) : n) >>> 0, latency: 1, hit: null }
  }
  write(address: number, width: Width, value: number) {
    const bytes = new Map(this.bytes)
    for (let i = 0; i < width; i++) bytes.set((address + i) >>> 0, (value >>> (i * 8)) & 255)
    return { data: value >>> 0, latency: 1, hit: null, memory: new Memory(bytes) }
  }
}
export function codeMemory(program: Program) {
  const bytes = new Map<number, number>()
  for (const [pc, { word }] of program.text)
    for (let i = 0; i < 4; i++) bytes.set(pc + i, (word >>> (8 * i)) & 255)
  return new Memory(bytes)
}
