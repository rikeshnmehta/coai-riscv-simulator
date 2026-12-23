import type { Ports, Signals } from '../hdl'
export type Port = { module: string; name: string; width: number }
export type Wire = { from: Port; to: Port }
export type Module<Context> = Ports & {
  id: string
  title: string
  read: (inputs: Signals, state: Context) => Signals
}
export type Netlist<C> = {
  nodes: Module<C>[]
  wires: Wire[]
  waves: Module<C>[][]
  incoming: Map<string, Wire[]>
}
export type Trace = Record<string, { inputs: Signals; outputs: Signals }>
export function schedule<C>(nodes: Module<C>[], links: Record<string, string>): Netlist<C> {
  const byId = new Map(nodes.map((node) => [node.id, node]))
  if (byId.size !== nodes.length) throw Error('Duplicate module')
  const incoming = new Map<string, Wire[]>()
  for (const node of nodes) {
    const edges = Object.entries(node.inputs).map(([name, width]) => {
      const path = links[node.id + '.' + name]
      const [module, port] = path?.split('.') ?? []
      if (byId.get(module)?.outputs[port] !== width)
        throw Error(`Missing or incompatible wire at ${node.id}.${name}`)
      return { from: { module, name: port, width }, to: { module: node.id, name, width } }
    })
    incoming.set(node.id, edges)
  }
  const done = new Set<string>(),
    waves: Module<C>[][] = []
  while (done.size < nodes.length) {
    const ready = nodes.filter(
      (n) => !done.has(n.id) && incoming.get(n.id)!.every((w) => done.has(w.from.module)),
    )
    if (!ready.length) throw Error('Combinational loop in wiring')
    waves.push(ready)
    for (const n of ready) done.add(n.id)
  }
  return { nodes, wires: [...incoming.values()].flat(), incoming, waves }
}
export function propagate<C>(net: Netlist<C>, wave: number, previous: Trace, state: C) {
  const trace = { ...previous }
  for (const node of net.waves[wave]) {
    const inputs = Object.fromEntries(
      net.incoming.get(node.id)!.map(({ from, to }) => [to.name, previous[from.module].outputs[from.name]]),
    )
    const out = node.read(inputs, state)
    const outputs = Object.fromEntries(
      Object.entries(node.outputs).map(([key, w]) => [
        key,
        w === 32 ? out[key] >>> 0 : (out[key] ?? 0) & (2 ** w - 1),
      ]),
    )
    trace[node.id] = { inputs, outputs }
  }
  return trace
}
