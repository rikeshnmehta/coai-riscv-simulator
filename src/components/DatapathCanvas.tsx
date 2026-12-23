import { useMemo, useState } from 'react'
import { CircuitBoard, Maximize2, Minimize2, Plus, ZoomIn, ZoomOut, Pencil } from 'lucide-react'
import { format, useSim } from '../store'
import { explain } from '../engine/explain'
import { step, waveName } from '../engine'
import { parts, type Part } from '../engine/hardware'
import type { Trace } from '../engine/graph'

export type Editable = Part | 'custom'
type Box = [number, number, number, number]
const boxes: Record<string, Box> = {
  pc: [22, 151, 124, 64],
  fetch: [22, 286, 147, 88],
  decode: [202, 145, 145, 184],
  imm: [202, 396, 145, 84],
  control: [386, 25, 211, 196],
  regs: [386, 254, 188, 120],
  branch: [386, 407, 188, 120],
  muxA: [640, 126, 145, 120],
  muxB: [640, 310, 145, 120],
  alu: [830, 190, 145, 120],
  next: [830, 348, 154, 180],
  mem: [1016, 45, 166, 160],
  wb: [1016, 247, 166, 120],
  clock: [1016, 407, 166, 120],
  custom: [640, 441, 145, 107],
}
// A trunk bundles the ports shared by a pair of components. Port rows are its live labels.
const routes: Record<string, string> = {
  'pc-fetch': 'M84 215 V286',
  'fetch-decode': 'M169 321 H185 V200 H202',
  'fetch-imm': 'M169 321 H185 V435 H202',
  'decode-control': 'M347 197 H364 V108 H386',
  'decode-regs': 'M347 274 H366 V289 H386',
  'decode-branch': 'M347 228 H358 V457 H386',
  'decode-mem': 'M275 145 V15 H1076 V45',
  'decode-clock': 'M347 309 H375 V567 H1057 V527',
  'pc-muxA': 'M84 151 V71 H317 V37 H377 V7 H673 V126',
  'pc-next': 'M22 180 H10 V578 H876 V528',
  'regs-muxA': 'M574 295 H609 V182 H640',
  'regs-muxB': 'M574 337 H640',
  'regs-branch': 'M485 374 V407',
  'regs-mem': 'M574 320 H624 V72 H1016',
  'imm-muxB': 'M347 433 H366 V390 H606 V392 H640',
  'imm-next': 'M347 459 H365 V557 H846 V528',
  'control-muxA': 'M597 148 H640',
  'control-muxB': 'M597 196 H616 V367 H640',
  'control-alu': 'M597 93 H901 V190',
  'control-mem': 'M597 54 H1016',
  'control-wb': 'M597 111 H999 V278 H1016',
  'control-next': 'M597 111 H808 V383 H830',
  'control-clock': 'M597 111 H999 V445 H1016',
  'muxA-alu': 'M785 188 H816 V230 H830',
  'muxB-alu': 'M785 366 H800 V273 H830',
  'branch-next': 'M574 479 H830',
  'regs-custom': 'M574 351 H595 V475 H640',
  'imm-custom': 'M347 470 H380 V399 H585 V497 H640',
  'pc-custom': 'M22 165 H4 V562 H601 V507 H640',
  'fetch-custom': 'M90 374 V552 H612 V511 H640',
  'control-custom': 'M597 208 H631 V530 H640',
  'branch-custom': 'M574 510 H640',
  'muxA-custom': 'M785 223 H792 V435 H675 V441',
  'muxB-custom': 'M714 430 V441',
  'custom-alu': 'M785 477 H821 V282 H830',
  'custom-wb': 'M785 477 H821 V336 H996 V334 H1016',
  'custom-next': 'M785 511 H830',
  'custom-mem': 'M785 477 H821 V175 H985 V147 H1016',
  'alu-mem': 'M975 228 H990 V165 H1016',
  'alu-next': 'M901 310 V348',
  'alu-wb': 'M975 271 H990 V315 H1016',
  'mem-wb': 'M1100 205 V247',
  'next-wb': 'M984 384 H1007 V348 H1016',
  'next-clock': 'M984 458 H1016',
  'wb-clock': 'M1100 367 V407',
}
const short: Record<string, string> = { funct3: 'f3', funct7: 'f7', MemToReg: 'MemToReg' }
// Long runs repeat their source value midway so it stays visible between blocks.
const badges: [string, string, number, number][] = [
  ['pc', 'pc', 84, 249],
  ['regs', 'rs2', 769, 72],
  ['control', 'ALUOp', 734, 93],
  ['alu', 'result', 901, 329],
  ['mem', 'load', 1100, 226],
  ['wb', 'value', 1100, 387],
]
type Hint = { x: number; y: number; title: string; id: string }
export function DatapathCanvas({
  open,
  expanded,
  toggle,
}: {
  open: (id: Editable) => void
  expanded: boolean
  toggle: () => void
}) {
  const { machine: m, cpu, format: mode, hardware, lab } = useSim()
  const [zoom, scale] = useState(1),
    [hint, setHint] = useState<Hint>()
  const trace: Trace = useMemo(() => (m.wave ? m.trace : m.halt ? {} : step(m, cpu).trace), [cpu, m])
  const active = cpu.waves[m.wave - 1]?.map((n) => n.id) ?? []
  const stretch = mode === 'Binary' ? 2.55 : mode === 'Hex' ? 1 : 1.3
  const height = hardware.wire ? 588 : 558
  const fmt = (v: number, w = 32) => format(v, mode, w, true)
  const lines = [...new Set(cpu.wires.map((w) => w.from.module + '-' + w.to.module))]
  const edited = (id: string) => id in hardware.edits
  const target = lab.target === 'muxB' && hardware.wire?.destination === 'alu.b' ? 'custom' : lab.target
  const waveLabel = waveName(cpu, m.wave)
  return (
    <section className={'panel datapath ' + (expanded ? 'expanded' : '')}>
      <header className="panel-title">
        <CircuitBoard />
        Single-cycle datapath
        <span className="insn">{trace.pc && m.program.text.get(trace.pc.outputs.pc)?.source}</span>
        <span className="grow" />
        <button className="subtle" onClick={() => open('custom')}>
          <Plus />
          {hardware.wire ? 'Edit wiring' : 'Add module'}
        </button>
        <div className="divider" />
        <button aria-label="Zoom out" disabled={zoom <= 1} onClick={() => scale(zoom - 0.25)}>
          <ZoomOut />
        </button>
        <button aria-label="Zoom in" disabled={zoom >= 2} onClick={() => scale(zoom + 0.25)}>
          <ZoomIn />
        </button>
        <button aria-label={expanded ? 'Restore workspace' : 'Expand datapath'} onClick={toggle}>
          {expanded ? <Minimize2 /> : <Maximize2 />}
        </button>
      </header>
      <div className="board" onScroll={() => setHint(undefined)}>
        <svg
          className="circuit"
          viewBox={`0 0 ${1200 * stretch} ${height}`}
          style={{
            width: `${100 * stretch * zoom}%`,
            minWidth: `${816 * stretch * zoom}px`,
            height: `${zoom * 100}%`,
            minHeight: `${height * 0.67 * zoom}px`,
          }}
          role="group"
          aria-label="RV32I datapath"
        >
          <g transform={`scale(${stretch} 1)`}>
            {lines.map((key) => {
              const [from] = key.split('-')
              const live = active.includes(from)
              const color = live
                ? '#008e7b'
                : !trace[from]
                  ? '#c9d3df'
                  : from === 'control'
                    ? '#8666c7'
                    : '#6786ac'
              let d = routes[key]
              if (!hardware.wire)
                d = d.replace('V567', 'V537').replace('V578', 'V548').replace('V557', 'V532')
              if (hardware.wire && key === 'branch-next') d = 'M574 463 H621 V435 H813 V463 H830'
              return (
                <g key={key} fill="none" stroke={color} strokeWidth={live ? 3 : 1.65} strokeLinejoin="round">
                  <path d={d} stroke="#f7faff" strokeWidth={5} />
                  <path d={d} markerEnd={`url(#end-${key})`} />
                  <defs>
                    <marker
                      id={'end-' + key}
                      viewBox="0 0 8 8"
                      refX="7"
                      refY="4"
                      markerWidth={live ? 4 : 6}
                      markerHeight={live ? 4 : 6}
                      orient="auto"
                    >
                      <path d="M0 0L8 4L0 8Z" fill={color} stroke="none" />
                    </marker>
                  </defs>
                </g>
              )
            })}
          </g>
          {badges.map(([id, name, x, y]) => {
            const value = trace[id]?.outputs[name]
            if (
              value === undefined ||
              !cpu.wires.some(
                (w) =>
                  w.from.module === id && w.from.name === name && (id !== 'regs' || w.to.module === 'mem'),
              )
            )
              return null
            const label = fmt(value),
              width = label.length * 8.6 + 13
            const hot = active.includes(id),
              color = hot ? '#007965' : id === 'control' ? '#7253ae' : '#466489'
            return (
              <g key={id} transform={`translate(${x * stretch} ${y})`} pointerEvents="none">
                <rect
                  x={-width / 2}
                  y={-9.5}
                  rx={4}
                  width={width}
                  height={19}
                  fill={hot ? '#d1faee' : '#f8fbff'}
                  stroke={color}
                />
                <text
                  y={4.5}
                  textAnchor="middle"
                  fontFamily="monospace"
                  fontSize={13.5}
                  fontWeight="600"
                  fill={color}
                >
                  {label}
                </text>
              </g>
            )
          })}
          {cpu.nodes.map((n) => {
            const { id, title } = n
            const [x, y, baseWidth, h] = boxes[id],
              w = baseWidth * stretch
            const editable = id in parts || id === 'custom'
            const hot = active.includes(id),
              ready = !!trace[id],
              control = id === 'control'
            const ink = hot
              ? '#007967'
              : control
                ? '#7050b3'
                : id.startsWith('mux') || id === 'custom'
                  ? '#996018'
                  : id === 'alu'
                    ? '#087e77'
                    : '#275384'
            const fill = hot
              ? '#cbf6ea'
              : control
                ? '#ede8fc'
                : id.startsWith('mux') || id === 'custom'
                  ? '#fff1d8'
                  : id === 'alu'
                    ? '#d4f4f1'
                    : '#e4effd'
            const rows = [
              ...Object.entries(n.inputs).map(([name, width]) => {
                const src = cpu.incoming.get(id)!.find((w) => w.to.name === name)!.from
                return { name, width, v: trace[src.module]?.outputs[src.name], out: false }
              }),
              ...Object.entries(n.outputs).map(([name, width]) => ({
                name,
                width,
                v: trace[id]?.outputs[name],
                out: true,
              })),
            ]
            const show = (e: React.MouseEvent | React.FocusEvent) => {
              const rect = e.currentTarget.getBoundingClientRect()
              const left = rect.left + rect.width / 2
              setHint({
                x: Math.max(8, Math.min(window.innerWidth - 316, left - 150)),
                y: rect.bottom + 160 > window.innerHeight ? Math.max(6, rect.top - 154) : rect.bottom + 9,
                title,
                id,
              })
            }
            const click = () => {
              if (editable) {
                setHint(undefined)
                open(id as Editable)
              }
            }
            return (
              <g
                key={id}
                transform={`translate(${x * stretch} ${y})`}
                className={editable ? 'editable' : ''}
                role={editable ? 'button' : 'group'}
                aria-label={title}
                tabIndex={0}
                onMouseEnter={show}
                onMouseLeave={() => setHint(undefined)}
                onFocus={show}
                onBlur={() => setHint(undefined)}
                onClick={click}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') click()
                }}
              >
                {hot && <rect x={-4} y={-4} width={w + 8} height={h + 8} rx={12} fill="#9be7d6" />}
                <rect
                  width={w}
                  height={h}
                  rx={8}
                  fill={ready ? 'white' : '#f8fafc'}
                  stroke={id === target ? '#db821e' : ink}
                  strokeWidth={hot || id === target ? 2.6 : 1.35}
                  strokeOpacity={ready || id === target ? 1 : 0.6}
                />
                <path d={`M1 31 V8 Q1 1 8 1 H${w - 8} Q${w - 1} 1 ${w - 1} 8 V31 Z`} fill={fill} />
                <text
                  x={w / 2 - (editable ? 6 : 0)}
                  y={21}
                  fill={ink}
                  textAnchor="middle"
                  fontSize={id === 'fetch' ? 13.5 : 15.5}
                  fontWeight={700}
                >
                  {title}
                </text>
                {editable && (
                  <Pencil x={w - 21} y={9} width={13} height={13} color={edited(id) ? '#bc6409' : ink} />
                )}
                {rows.map(({ name, width, v, out }, j) => {
                  const col = control ? j % 2 : 0,
                    row = control ? Math.floor(j / 2) : j
                  const rowCount = control ? 6 : rows.length
                  const y = 33 + ((h - 36) * (row + 0.5)) / rowCount + 5
                  const cell = control ? w / 2 : w
                  const str =
                    v === undefined
                      ? '—'
                      : width <= 4 && mode === 'Hex'
                        ? v.toString(16).toUpperCase()
                        : fmt(v, width)
                  const label = short[name] ?? name
                  const size = control ? 13.1 : 14.8
                  const limit = cell - 18 - label.length * (control ? 7 : 7.4)
                  return (
                    <g key={name} transform={`translate(${col * cell} ${y})`}>
                      <text
                        x={control ? 6 : 10}
                        fontSize={size}
                        fill={out ? ink : '#53657c'}
                        fontWeight={out ? 650 : 450}
                      >
                        {label}
                      </text>
                      <text
                        x={cell - (control ? 7 : 10)}
                        textAnchor="end"
                        fontFamily="monospace"
                        fontWeight={out ? 700 : 500}
                        fontSize={size}
                        textLength={str.length * size * 0.61 > limit ? limit : undefined}
                        lengthAdjust="spacingAndGlyphs"
                        fill={v === undefined ? '#a7b6c6' : out ? ink : '#27384f'}
                      >
                        {str}
                      </text>
                    </g>
                  )
                })}
              </g>
            )
          })}
        </svg>
      </div>
      <footer className="board-footer">
        <span className="wave">
          Wave {m.wave}/{cpu.waves.length}
        </span>
        <span className="wave-bars">
          {cpu.waves.map((_, i) => (
            <i key={i} className={i < m.wave ? 'passed' : ''} />
          ))}
        </span>
        <span className="truncate">{m.wave ? waveLabel : 'Signal preview'}</span>
        <span className="grow" />
        <span className="legend">
          <i />
          Data <i />
          Control <i />
          Active
        </span>
      </footer>
      {hint && (
        <aside className="tooltip" role="tooltip" style={{ left: hint.x, top: hint.y }}>
          <b>{hint.title}</b>
          {explain(hint.id, trace, (v) => fmt(v))}
        </aside>
      )}
    </section>
  )
}
