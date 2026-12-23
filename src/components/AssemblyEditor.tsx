import { lazy, Suspense, useMemo } from 'react'
import { FileCode2, CircleCheck, AlertCircle, Dot } from 'lucide-react'
import { assemble } from '../assembler'
import { useSim } from '../store'
export const CodeEditor = lazy(() => import('./CodeEditor'))
export function AssemblyEditor() {
  const { machine: m, source, assembled, edit } = useSim()
  const dirty = source !== assembled
  const program = useMemo(() => (dirty ? assemble(source) : m.program), [source, dirty, m.program])
  const line = dirty ? undefined : program.text.get(m.pc)?.line
  const error = program.errors[0]
  return (
    <section className="panel assembly">
      <header className="panel-title">
        <FileCode2 />
        Assembly
        <span className="grow" />
        <small>main.s</small>
      </header>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0">
          <Suspense fallback={<pre className="p-4 text-sm">{source}</pre>}>
            <CodeEditor value={source} language="rv32" onChange={edit} line={line} errors={program.errors} />
          </Suspense>
        </div>
      </div>
      <footer className={error ? 'issue' : dirty ? 'dirty' : ''}>
        {error ? (
          <>
            <AlertCircle />
            Line {error.line} · {error.message}
          </>
        ) : dirty ? (
          <>
            <Dot />
            Edited · Assemble to run
          </>
        ) : (
          <>
            <CircleCheck />
            Assembled <span className="muted">·</span> {program.text.size} instructions
          </>
        )}
      </footer>
    </section>
  )
}
