import { useState } from 'react'
import { Binary, Database, FileDigit, ChevronRight, ChevronLeft } from 'lucide-react'
import { format, useSim } from '../store'
import { abi } from '../isa'
import { DATA } from '../assembler'
export function RegisterAndMemoryPane() {
  const { machine: m, format: mode } = useSim()
  const [tab, select] = useState(0),
    [base, setBase] = useState(DATA),
    [entry, enter] = useState('')
  const fmt = (v: number) => format(v, mode)
  const pc = format(m.pc, mode)
  const rows =
    tab === 1 ? Array.from({ length: 32 }, (_, i) => (base + 4 * i) >>> 0) : [...m.program.text.keys()]
  return (
    <section className="panel state">
      <header className="flex items-center">
        <div className="tabs flex">
          {['Registers', 'Data memory', 'Instruction memory'].map((label, i) => {
            const Icon = [Binary, Database, FileDigit][i]
            return (
              <button key={label} className={tab === i ? 'selected' : ''} onClick={() => select(i)}>
                <Icon />
                {label}
              </button>
            )
          })}
        </div>
        <span className="grow" />
        <div className={'pc ' + (m.changed.includes(-1) ? 'changed' : '')}>
          PC <code>{pc}</code>
        </div>
      </header>
      {tab === 0 ? (
        <div className="scroll-area">
          <div className={'registers ' + (mode === 'Binary' ? 'bits' : '')}>
            {[0, 8, 16, 24].map((start) => (
              <table key={start}>
                <thead>
                  <tr>
                    <th>Reg</th>
                    <th>ABI</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {abi.slice(start, start + 8).map((name, k) => {
                    const i = k + start
                    return (
                      <tr key={i} className={m.changed.includes(i) ? 'changed' : ''}>
                        <td>x{i}</td>
                        <td>{name}</td>
                        <td>{fmt(m.regs[i])}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ))}
          </div>
        </div>
      ) : (
        <>
          {tab === 1 && (
            <form
              className="address-bar flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                if (entry.trim() && Number.isInteger(Number(entry))) {
                  setBase((Number(entry) & ~3) >>> 0)
                  enter('')
                }
              }}
            >
              <label>
                Address{' '}
                <input
                  aria-label="Address"
                  value={entry}
                  onChange={(e) => enter(e.target.value)}
                  placeholder={format(base, 'Hex')}
                  pattern="(0[xX][a-fA-F0-9]+|[0-9]+)"
                />
              </label>
              <button className="subtle">Go</button>
              <button type="button" title="Previous page" onClick={() => setBase((base - 128) >>> 0)}>
                <ChevronLeft />
              </button>
              <button type="button" title="Next page" onClick={() => setBase((base + 128) >>> 0)}>
                <ChevronRight />
              </button>
              <button type="button" onClick={() => setBase(0)}>
                Zero
              </button>
              <button type="button" onClick={() => setBase(DATA)}>
                .data
              </button>
              {m.store !== undefined && (
                <button type="button" onClick={() => setBase(m.store! & ~3)}>
                  Last store
                </button>
              )}
            </form>
          )}
          <div className="scroll-area" key={tab}>
            <table className="memory">
              <thead>
                <tr>
                  <th>Address</th>
                  <th>Word</th>
                  {tab === 1 ? (
                    [0, 1, 2, 3].map((i) => <th key={i}>Byte +{i}</th>)
                  ) : (
                    <>
                      <th>Source</th>
                      <th>Line</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map((addr) => (
                  <tr
                    key={addr}
                    className={
                      (tab === 1 ? m.store !== undefined && addr === (m.store & ~3) >>> 0 : m.pc === addr)
                        ? 'changed'
                        : ''
                    }
                  >
                    <td>{format(addr, 'Hex')}</td>
                    <td>{fmt((tab === 1 ? m.dmem : m.imem).read(addr, 4).data)}</td>
                    {tab === 1 ? (
                      [0, 1, 2, 3].map((i) => (
                        <td key={i}>{format(m.dmem.read(addr + i, 1).data, mode, 8)}</td>
                      ))
                    ) : (
                      <>
                        <td>{m.program.text.get(addr)?.source}</td>
                        <td>{m.program.text.get(addr)?.line}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
