import { useEffect, useState } from 'react'
import Editor, { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { abi, isa } from '../isa'
import { pseudo } from '../isa/pseudo'
import type { Diagnostic } from '../assembler'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
loader.config({ monaco })
monaco.languages.register({ id: 'rv32' })
monaco.languages.setMonarchTokensProvider('rv32', {
  ignoreCase: true,
  keywords: [...isa.names.keys(), ...pseudo.keys()],
  regs: [...abi, 'fp', ...abi.map((_, i) => 'x' + i)],
  tokenizer: {
    root: [
      [/#.*|\/\/.*|;.*/, 'comment'],
      [/[a-z_.$][\w.$]*:/, 'label'],
      [/\.\w+/, 'directive'],
      [/[a-z_$][\w$]*/, { cases: { '@keywords': 'keyword', '@regs': 'register', '@default': 'label' } }],
      [/-?(?:0x[\da-f]+|0b[01]+|\d+)/, 'number'],
      [/"[^"]*"/, 'string'],
    ],
  },
})
monaco.languages.register({ id: 'sv' })
monaco.languages.setMonarchTokensProvider('sv', {
  keywords:
    'module endmodule input output wire logic reg signed assign always_comb begin end if else case casez endcase default'.split(
      ' ',
    ),
  tokenizer: {
    root: [
      [/\/\/.*/, 'comment'],
      [/\/\*/, 'comment', '@comment'],
      [/\d+'[sS]?[bBoOhHdD][\da-fA-FxXzZ?_]+|'[01]|\d+/, 'number'],
      [/[a-zA-Z_$][\w$]*/, { cases: { '@keywords': 'keyword', '@default': 'identifier' } }],
    ],
    comment: [
      [/[^*]+/, 'comment'],
      [/\*\//, 'comment', '@pop'],
      [/\*/, 'comment'],
    ],
  },
})
monaco.editor.defineTheme('lab-light', {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: '2258C5', fontStyle: 'bold' },
    { token: 'register', foreground: '713BB2' },
    { token: 'label', foreground: '006E6C' },
    { token: 'comment', foreground: '688376', fontStyle: 'italic' },
    { token: 'number', foreground: 'B05015' },
    { token: 'directive', foreground: '9B3A6A' },
  ],
  colors: {
    'editor.background': '#FFFFFF',
    'editor.foreground': '#203451',
    'editorLineNumber.foreground': '#94A1B1',
    'editorLineNumber.activeForeground': '#334663',
    'editor.selectionBackground': '#D5E7FC',
  },
})
type Props = {
  value: string
  language: 'rv32' | 'sv'
  onChange: (s: string) => void
  line?: number
  errors: Diagnostic[]
}
export default function CodeEditor({ value, language, onChange, line, errors }: Props) {
  const [editor, mount] = useState<monaco.editor.IStandaloneCodeEditor>()
  useEffect(() => {
    const model = editor?.getModel()
    if (!model) return
    monaco.editor.setModelMarkers(
      model,
      'diagnostics',
      errors.map(({ line, message }) => ({
        message,
        severity: monaco.MarkerSeverity.Error,
        startLineNumber: line,
        endLineNumber: line,
        startColumn: 1,
        endColumn: model.getLineMaxColumn(Math.min(line, model.getLineCount())),
      })),
    )
  }, [editor, errors])
  useEffect(() => {
    if (!editor || !line || !editor.getModel()) return
    const marks = editor.createDecorationsCollection([
      {
        range: new monaco.Range(line, 1, line, 1),
        options: {
          isWholeLine: true,
          className: 'execution-line',
          linesDecorationsClassName: 'execution-pointer',
        },
      },
    ])
    editor.revealLineInCenterIfOutsideViewport(line)
    return () => marks.clear()
  }, [editor, line, value])
  return (
    <Editor
      value={value}
      language={language}
      theme="lab-light"
      onMount={mount}
      onChange={(v) => onChange(v ?? '')}
      options={{
        ariaLabel: language === 'rv32' ? 'Assembly editor' : 'SystemVerilog editor',
        minimap: { enabled: false },
        automaticLayout: true,
        fontSize: 14,
        lineHeight: 23,
        fontFamily: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
        fontLigatures: false,
        lineNumbersMinChars: 3,
        renderLineHighlight: 'none',
        folding: false,
        scrollBeyondLastLine: false,
        tabSize: 4,
        padding: { top: 13, bottom: 12 },
        overviewRulerLanes: 0,
        hideCursorInOverviewRuler: true,
        guides: { indentation: false },
        scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
        wordWrap: language === 'sv' ? 'on' : 'off',
        stickyScroll: { enabled: false },
        quickSuggestions: false,
        contextmenu: true,
      }}
    />
  )
}
