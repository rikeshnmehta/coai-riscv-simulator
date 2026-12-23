import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Cpu,
  ChevronDown,
  GraduationCap,
  CircleHelp,
  Layers3,
  StepForward,
  SkipForward,
  Undo2,
  Play,
  Pause,
  RotateCcw,
  X,
  Braces,
} from 'lucide-react'
import { formats, useSim, type Format } from './store'
import { labs } from './challenges'
import { AssemblyEditor } from './components/AssemblyEditor'
import { DatapathCanvas, type Editable } from './components/DatapathCanvas'
import { RegisterAndMemoryPane } from './components/RegisterAndMemoryPane'
import { Dialog, SVModuleModal } from './components/SVModuleModal'
import './styles.css'

function App() {
  const sim = useSim()
  const { machine: m, advance, running, lab, hardware } = sim
  const [module, edit] = useState<Editable>()
  const [help, guide] = useState(false)
  const [expanded, expand] = useState(false)
  const [newLab, promptLab] = useState<string>()
  const dirty = sim.source !== sim.assembled,
    blocked = !!m.halt || dirty
  const stop = () => useSim.setState({ running: false })
  const open = (id: Editable) => {
    stop()
    edit(id)
  }
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => advance(false), 350)
    return () => clearInterval(timer)
  }, [running, advance])
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !module && !help) expand(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [module, help])
  const changeLab = (id: string) => {
    stop()
    if (!newLab && (sim.source !== lab.program || sim.hardware !== lab.hardware)) {
      promptLab(id)
      return
    }
    sim.load(labs.find((l) => l.id === id)!)
    promptLab(undefined)
  }
  const status = dirty ? 'Edited' : m.halt || (running ? 'Running' : m.wave ? 'Paused' : 'Ready')
  return (
    <main>
      <header className="topbar flex items-center">
        <div className="brand flex items-center">
          <div className="mark">
            <Cpu />
          </div>
          RISC-V Simulator
        </div>
        <span className="isa">RV32I</span>
        <div className="grow" />
        <label className="lab-choice flex items-center">
          <GraduationCap />
          <span>Lab challenge</span>
          <select value={lab.id} aria-label="Lab challenge" onChange={(e) => changeLab(e.target.value)}>
            {labs.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
          <ChevronDown className="down" />
        </label>
        <button
          className="help"
          aria-label="Quick guide"
          onClick={() => {
            stop()
            guide(true)
          }}
        >
          <CircleHelp />
        </button>
      </header>
      <nav className="tools flex items-center">
        <button className="primary" disabled={running} onClick={sim.build}>
          <Layers3 />
          Assemble
        </button>
        <div className="divider" />
        <button disabled={blocked || running} onClick={() => advance(true)}>
          <StepForward />
          Micro-step
        </button>
        <button disabled={blocked || running} onClick={() => advance(false)}>
          <SkipForward />
          Step instruction
        </button>
        <button disabled={!sim.history.length || running || dirty} onClick={sim.back}>
          <Undo2 />
          Step back
        </button>
        <div className="divider" />
        <button className="run" disabled={blocked} onClick={() => useSim.setState({ running: !running })}>
          {running ? (
            <>
              <Pause />
              Pause
            </>
          ) : (
            <>
              <Play />
              Run
            </>
          )}
        </button>
        <button onClick={sim.reset}>
          <RotateCcw />
          Reset
        </button>
        <span className="grow" />
        <div className="status flex items-center">
          <i className={blocked ? 'stopped' : ''} />
          {status}
        </div>
        <div className="divider" />
        <span className="cycles">
          Cycles <b>{m.cycles}</b>
        </span>
        <label className="radix">
          <select
            value={sim.format}
            aria-label="Number format"
            onChange={(e) => useSim.setState({ format: e.target.value as Format })}
          >
            {formats.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <ChevronDown className="down" />
        </label>
      </nav>
      {lab.target && (
        <div className="lab-banner flex items-center">
          <b>{lab.name}</b>{' '}
          <span>
            {lab.id === 'mux'
              ? 'Complete Mux B or add a custom mux.'
              : 'Implement the combinational controller.'}
          </span>
          <button
            onClick={() =>
              open(lab.target === 'muxB' && hardware.wire?.destination === 'alu.b' ? 'custom' : lab.target!)
            }
          >
            <Braces />
            Open lab
          </button>
        </div>
      )}
      <div className="workspace">
        <AssemblyEditor />
        <DatapathCanvas open={open} expanded={expanded} toggle={() => expand(!expanded)} />
        <RegisterAndMemoryPane />
      </div>
      {module && <SVModuleModal id={module} close={() => edit(undefined)} />}
      {help && (
        <Dialog close={() => guide(false)} label="Quick guide">
          <header className="panel-title">
            <CircleHelp />
            Quick guide
            <span className="grow" />
            <button aria-label="Close" onClick={() => guide(false)}>
              <X />
            </button>
          </header>
          <article>
            <h3>1 · Assemble a program</h3>
            <p>
              Edit main.s, then assemble. Code begins at 0 and data at 0x1000. The sample sums 1 through 5.
              Look for 15 in a0 and in data memory.
            </p>
            <h3>2 · Follow the signals</h3>
            <p>
              The preview shows the first instruction before execution. Micro-step advances one wave. Step
              instruction completes the current cycle. The clock edge commits writes and leaves the completed
              signals visible. The editor highlights the next PC.
            </p>
            <p>
              Each line bundles the signals between two components. Bold rows are outputs. Hover for an
              explanation. Step back undoes one action. Reset keeps your source and current hardware.
            </p>
            <h3>3 · Change the hardware</h3>
            <p>
              Click a pencil-marked block to edit its SystemVerilog. Choose a lab for a starter design and
              tests. Apply a failing design to trace the fault. Your work stays in this tab until you reload
              or switch labs.
            </p>
          </article>
        </Dialog>
      )}
      {newLab && (
        <Dialog close={() => promptLab(undefined)} label="Switch lab">
          <article>
            <h3>Switch lab?</h3>
            <p>This will replace your edited assembly and hardware with the selected starter.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => promptLab(undefined)}>Cancel</button>
              <button className="primary" onClick={() => changeLab(newLab)}>
                Switch lab
              </button>
            </div>
          </article>
        </Dialog>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
