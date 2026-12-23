import { expect, test } from '@playwright/test'
import { advance, examples, predict, start, titles, waves } from '../tests/rv32i/expectations'

// Inputs become visible on the wave that produces them, even before their consumer resolves.
const available: Record<string, Record<string, number>> = {
  pc: {},
  fetch: { addr: 1 },
  decode: { word: 2 },
  imm: { word: 2 },
  control: { opcode: 3, funct3: 3, funct7: 3 },
  regs: { r1: 3, r2: 3 },
  muxA: { rs1: 4, pc: 1, ASel: 4 },
  muxB: { a: 4, b: 3, sel: 4 },
  branch: { rs1: 4, rs2: 4, funct3: 3 },
  alu: { a: 5, b: 5, ALUOp: 4 },
  mem: { addr: 6, store: 4, funct3: 3, MemRead: 4, MemWrite: 4 },
  next: { pc: 1, imm: 3, result: 6, Branch: 4, match: 5, PCSrc: 4 },
  wb: { result: 6, load: 7, link: 7, MemToReg: 4 },
  clock: { rd: 3, RegWrite: 4, value: 8, nextPC: 7 },
}
test('replay the RV32I reference programs on the visible datapath', async ({ page }) => {
  test.setTimeout(300_000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(process.env.RV32_SITE_URL ?? '/')
  const editor = page.locator('.assembly .monaco-editor')
  await expect(editor).toBeVisible({ timeout: 30_000 })
  for (const e of examples)
    await test.step(e.name, async () => {
      // The inner text layer may scroll above the viewport during long programs.
      await editor.click({ position: { x: 95, y: 50 } })
      await page.keyboard.press('ControlOrMeta+a')
      await page.keyboard.insertText(e.source)
      await expect(page.locator('.assembly footer.dirty')).toBeVisible()
      await page.getByRole('button', { name: 'Assemble', exact: true }).click()
      await expect(page.locator('.status')).toHaveText('Ready')
      let state = start(e)
      const frames = e.steps.map((delta) => {
        const before = state
        const { trace } = predict(e.words[state.pc / 4], before)
        state = advance(before, delta)
        return { before, after: state, trace, delta }
      })
      // Run one batch per program. Only DOM buttons and rendered values are used.
      await page.evaluate(
        async ({ frames, waves, titles, available, words, halt }) => {
          const button = (name: string) =>
            [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!
          const micro = button('Micro-step')
          const click = async (b: HTMLButtonElement) => {
            if (b.disabled) throw Error('Disabled button ' + b.textContent)
            b.click()
            await Promise.resolve()
          }
          let point = 'Assembly'
          const check = (label: string, expected: unknown, actual: unknown) => {
            if (expected !== actual) throw Error(`${point} · ${label} expected ${expected}, got ${actual}`)
          }
          const dataRows = () => [...document.querySelectorAll<HTMLTableRowElement>('.memory tbody tr')]
          const memory = async (mem: Record<string, number>) => {
            await click(button('Data memory'))
            for (const addr of new Set([4096, ...Object.keys(mem).map((a) => Number(a) & ~127)])) {
              if (Number(dataRows()[0].cells[0].textContent) !== addr) {
                const input = document.querySelector<HTMLInputElement>('.address-bar input')!
                Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
                  input,
                  String(addr),
                )
                input.dispatchEvent(new Event('input', { bubbles: true }))
                await Promise.resolve()
                await click(button('Go'))
              }
              const rows = dataRows()
              check('memory rows', 32, rows.length)
              rows.forEach((row, i) => {
                const a = addr + 4 * i
                check('address', a, Number(row.cells[0].textContent))
                let word = 0
                for (let j = 0; j < 4; j++) {
                  const byte = mem[a + j] ?? 0
                  word += byte * 256 ** j
                  check('byte ' + (a + j), byte, Number(row.cells[j + 2].textContent))
                }
                check('word ' + a, word, Number(row.cells[1].textContent))
              })
            }
            await click(button('Registers'))
          }
          await click(button('Instruction memory'))
          const code = dataRows()
          check('instruction count', words.length, code.length)
          code.forEach(({ cells }, i) => {
            check('address', i * 4, Number(cells[0].textContent))
            check('instruction', words[i], Number(cells[1].textContent))
          })
          await memory(frames[0].before.mem)
          const blocks = Object.fromEntries(
            Object.entries(titles).map(([id, title]) => [
              id,
              document.querySelector(`svg.circuit g[aria-label="${title}"]`)!,
            ]),
          )
          const active = Object.fromEntries(waves.flatMap((nodes, i) => nodes.map((id) => [id, i + 1])))
          const labels: Record<string, string> = { funct3: 'f3', funct7: 'f7' }
          for (const [cycle, f] of frames.entries()) {
            for (let w = 1; w <= waves.length; w++) {
              point = `Instruction ${cycle + 1}, wave ${w}`
              await click(micro)
              check('wave', `Wave ${w}/9`, document.querySelector('.wave')!.textContent)
              const state = w === 9 ? f.after : f.before
              check('PC', state.pc, Number(document.querySelector('.pc code')!.textContent))
              const registers = document.querySelectorAll<HTMLTableRowElement>('.registers tbody tr')
              check('register count', 32, registers.length)
              registers.forEach((tr, i) => {
                check('x' + i, state.regs[i], Number(tr.cells[2].textContent))
                check('highlight x' + i, w === 9 && i === f.delta.reg?.[0], tr.classList.contains('changed'))
              })
              for (const [id, block] of Object.entries(blocks)) {
                check(id + ' active', w === active[id], !!block.querySelector(':scope > rect[x="-4"]'))
                const rows = [...block.querySelectorAll(':scope > g')]
                const displayed = Object.fromEntries(
                  rows.map((g) => [g.firstElementChild!.textContent!, g.lastElementChild!.textContent!]),
                )
                const { inputs, outputs } = f.trace[id]
                check(
                  id + ' port count',
                  Object.keys(inputs).length + Object.keys(outputs).length,
                  rows.length,
                )
                for (const [name, expected] of Object.entries({ ...inputs, ...outputs })) {
                  const ready = Object.hasOwn(inputs, name) ? available[id][name] : active[id]
                  const actual = displayed[labels[name] ?? name]
                  check(
                    id + '.' + name,
                    w >= ready ? expected : null,
                    actual === '—' ? null : parseInt(actual, 16),
                  )
                }
              }
              if (f.delta.write && w >= 8) await memory(state.mem)
            }
            if (cycle % 6 === 5) await new Promise((resolve) => setTimeout(resolve, 0))
          }
          check('halt', halt, document.querySelector('.status')!.textContent)
          await memory(frames[frames.length - 1].after.mem)
        },
        { frames, waves, titles, available, words: e.words, halt: e.halt },
      )
      expect(errors).toEqual([])
    })
})
