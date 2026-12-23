import { Suspense, useMemo, useRef, useState, useEffect, type ReactNode } from 'react'
import { X, CircleCheck, CircleX, Play, Save, Trash2, RotateCcw, Braces } from 'lucide-react'
import { evaluator, testbench, type Signals, type Vector } from '../hdl'
import {
  parts,
  standard,
  sources,
  selects,
  destinations,
  customTemplate,
  type Wiring,
} from '../engine/hardware'
import { controlVectors, muxVectors } from '../challenges'
import { useSim } from '../store'
import { CodeEditor } from './AssemblyEditor'
import type { Editable } from './DatapathCanvas'

export function Dialog({
  children,
  close,
  label,
}: {
  children: ReactNode
  close: () => void
  label: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={ref} aria-label={label} onCancel={close}>
      {children}
    </dialog>
  )
}
const list = (signals: Signals) =>
  Object.entries(signals)
    .map(([k, v]) => `${k}=${v}`)
    .join('  ')
export function TestRunnerPanel({ results }: { results: ReturnType<typeof testbench> }) {
  return (
    <div className="tests">
      <strong>
        {results.filter((t) => t.pass).length} / {results.length} passed
      </strong>
      {results.map((t) => (
        <details key={t.name} open={!t.pass || undefined}>
          <summary>
            {t.pass ? <CircleCheck /> : <CircleX className="fail" />}
            {t.name} · {t.pass ? 'Pass' : 'Fail'}
          </summary>
          <b>Inputs</b>
          <code>{list(t.inputs)}</code>
          <b>Expected</b>
          <code>{list(t.expected)}</code>
          <b>Actual</b>
          <code>{list(t.actual) || 'No outputs'}</code>
        </details>
      ))}
    </div>
  )
}
function WiringPanel({ wire, set }: { wire: Wiring; set: (w: Wiring) => void }) {
  return (
    <div className="wiring">
      <h3>Connect ports</h3>
      {(['a', 'b', 'sel', 'destination'] as const).map((key) => (
        <label key={key}>
          {key === 'destination' ? 'y →' : key}
          <select
            aria-label={key}
            value={wire[key]}
            onChange={(e) => set({ ...wire, [key]: e.target.value })}
          >
            {(key === 'destination' ? destinations : key === 'sel' ? selects : sources).map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
      <p>
        The output replaces the selected input wire. Tests exercise module logic. Step the program to check
        your wiring.
      </p>
    </div>
  )
}
export function SVModuleModal({ id, close }: { id: Editable; close: () => void }) {
  const { hardware, apply, lab } = useSim()
  const custom = id === 'custom',
    part = custom ? parts.muxB : parts[id]
  const title = custom ? 'Custom mux' : part.name
  const starter = custom ? customTemplate : (lab.hardware.edits[id] ?? part.source)
  const [source, edit] = useState(hardware.edits[id] ?? starter)
  const [wire, setWire] = useState(hardware.wire ?? standard)
  const [results, report] = useState<ReturnType<typeof testbench>>()
  const [tab, select] = useState('Guide')
  const target = lab.target === (custom ? 'muxB' : id)
  const vectors: Vector[] = target
    ? lab.vectors
    : id === 'control'
      ? controlVectors
      : custom || id === 'muxB'
        ? muxVectors
        : []
  const { circuit, errors } = useMemo(() => {
    try {
      return { circuit: evaluator.compile(source), errors: [] }
    } catch (e) {
      const issue = e as { line: number; message: string }
      return { errors: [{ line: issue.line || 1, message: issue.message }] }
    }
  }, [source])
  const mismatch =
    circuit &&
    (['inputs', 'outputs'] as const).some((direction) =>
      Object.entries(part.ports[direction]).some(([k, w]) => circuit[direction][k] !== w),
    )
  const change = (s: string) => {
    edit(s)
    report(undefined)
  }
  function save() {
    if (!circuit) return
    const edits = { ...hardware.edits, [id]: source }
    if (!custom && source === part.source) delete edits[id]
    apply({ edits, wire: custom ? wire : hardware.wire })
    close()
  }
  return (
    <Dialog label="SystemVerilog editor" close={close}>
      <header className="panel-title">
        <Braces />
        {title}
        <small>SystemVerilog</small>
        <div className="grow" />
        <button aria-label="Close editor" onClick={close}>
          <X />
        </button>
      </header>
      <div className="modal-body">
        <div className="sv-code">
          <Suspense fallback="Loading editor…">
            <CodeEditor language="sv" value={source} onChange={change} errors={errors} />
          </Suspense>
          <footer className={circuit ? '' : 'issue'}>
            {errors[0]
              ? `Line ${errors[0].line} · ${errors[0].message}`
              : mismatch
                ? 'Port mismatch · Unconnected signals default to zero'
                : 'Syntax OK · Applying resets execution'}
          </footer>
        </div>
        <aside>
          <div className="tabs flex">
            {['Guide', 'Ports', ...(vectors.length ? ['Tests'] : [])].map((t) => (
              <button key={t} className={tab === t ? 'selected' : ''} onClick={() => select(t)}>
                {t}
              </button>
            ))}
          </div>
          <div className="docs" key={tab}>
            {tab === 'Guide' && (
              <>
                {custom && <WiringPanel wire={wire} set={setWire} />}
                <h3>{target ? lab.name : 'Behavior'}</h3>
                {(target ? lab.docs : part.description).split('\n').map((p) => (
                  <p key={p}>{p}</p>
                ))}
                <p>Use combinational logic only. You can apply a design even if its tests fail.</p>
              </>
            )}
            {tab === 'Ports' &&
              (['inputs', 'outputs'] as const).map((direction) => (
                <div key={direction}>
                  <h3>{direction}</h3>
                  {Object.entries(part.ports[direction]).map(([k, v]) => (
                    <div className="port" key={k}>
                      <code>{k}</code>
                      {v} bit{v === 1 ? '' : 's'}
                    </div>
                  ))}
                </div>
              ))}
            {tab === 'Tests' &&
              (results ? (
                <TestRunnerPanel results={results} />
              ) : (
                <p>
                  Run {vectors.length} test vectors against the current editor contents. The processor will
                  keep its current design until you apply.
                </p>
              ))}
          </div>
        </aside>
      </div>
      <div className="modal-actions flex items-center gap-2">
        <button onClick={() => change(starter)}>
          <RotateCcw />
          Restore starter
        </button>
        {custom && hardware.wire && (
          <button
            onClick={() => {
              const edits = { ...hardware.edits }
              delete edits.custom
              apply({ edits })
              close()
            }}
          >
            <Trash2 />
            Remove
          </button>
        )}
        <div className="grow" />
        {!!vectors.length && (
          <button
            className="outline-btn"
            disabled={!circuit}
            onClick={() => {
              report(testbench(circuit!, vectors))
              select('Tests')
            }}
          >
            <Play />
            Run tests
          </button>
        )}
        <button className="primary" disabled={!circuit} onClick={save}>
          <Save />
          {custom ? 'Apply wiring' : 'Apply design'}
        </button>
      </div>
    </Dialog>
  )
}
