# COAI RISC-V Simulator

A browser-based RV32I teaching lab. Write assembly, follow one instruction through a single-cycle processor, then edit a hardware block in SystemVerilog and see what changes. All assembly, evaluation, simulation and grading run on the client. The build includes Monaco and its worker.

## Run locally

Use Node.js 22.12+ or 24 and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The example is already assembled. Click **Run** to sum 1 through 5. When `ebreak` stops execution, `a0` and the word at `0x00001000` should both contain `0x0000000F`.

For a production build, run `npm run build` and serve the contents of `dist/` over HTTP. `npm run preview` serves the build locally. The relative asset paths support a static subdirectory such as a GitHub Pages project site. No backend, credentials or CDN are required.

## Follow an instruction

1. Click **Reset**. The diagram previews the first instruction without modifying architectural state.
2. Click **Micro-step**. Each click resolves the next set of components whose inputs are ready. Green highlights the latest wave. A dash means a signal is still pending. Blue and violet paths carry data and control signals respectively. A shared path bundles wires between the same components. Each port displays its value, with outputs in bold.
3. Hover over Mux B. Compare `sel` with the control unit's `ALUSrc` and follow `y` to input `b` of the ALU.
4. Click **Step instruction** to complete the current cycle. The clock edge commits register, PC and memory writes together. The diagram retains the completed instruction while the editor points to the next instruction.
5. Click **Step back** to restore the previous action, including a partially evaluated instruction. History holds the most recent 1,000 advances. **Assemble**, **Reset** and applying hardware restart execution and clear history.

Use the number-format selector for hex, signed decimal, unsigned decimal or binary. Narrow indices and control fields are unsigned. The memory address field accepts decimal or hexadecimal addresses. Zoom or expand the diagram for larger labels. Wide values and small windows can be scrolled.

## Lab challenges

Choose a lab in the top bar. Open the highlighted component or use **Open lab**. The guide, port list and test results sit beside the editor. **Run tests** checks the draft without changing the processor. **Apply design** installs it even when the vectors fail. A syntax error is reported at its source line. Missing connections default to zero.

### 01 · Operand mux

Implement a two-input, 32-bit mux. First try reversing the inputs. Inspect the failing vectors and trace the incorrect operand through the ALU and writeback. After correction, the six vectors should pass and the supplied program should finish with `a0 = 10` and `a1 = 14`.

**Add module** instantiates one custom mux with editable SystemVerilog. The wiring form accepts compatible upstream buses and one downstream destination. For this lab connect `a` to `regs.rs2`, `b` to `imm.imm`, `sel` to `control.ALUSrc` and `y` to `alu.b`. The new output takes over that input. The original Mux B remains visible for comparison. **Edit wiring → Remove** restores the original connection. Vectors check module behavior, so run the program to verify the wiring too.

### 02 · Control unit

Write a combinational controller using the supplied port contract and safe defaults. The guide explains the select encodings. The testbench includes one vector per supported instruction, with inputs, expected signals and actual signals. Trace the store, load and taken branch in the exercise. Success leaves `a0 = 7`. The starter deliberately leaves controls low.

Free exploration provides working modules. Seven combinational blocks can be edited in place, including the control unit, both operand muxes, ALU, comparator, next-PC logic and writeback. Changes live in the current tab. Copy work out before reloading or replacing a lab.

## Execution model and scope

- The ISA registry covers RV32I arithmetic, shifts, comparisons, branches, jumps, upper immediates, loads, stores, `fence`, `ecall` and `ebreak`. Pseudo-instructions include `li`, `mv`, `nop`, `j`, `ret` and `la`. One line may expand to several instructions.
- Text starts at zero and data at `0x1000` in separate memories. The assembler supports labels, ABI and numeric register names, `.text`, `.data`, `.word`, `.half`, `.byte`, `.space`, `.align` (power of two), `.ascii`, `.asciz` and `.string`. Use `la` to load a data label's address.
- Registers start at zero. `x0` remains zero. Memory is sparse, little-endian and zero-filled, with unaligned data access allowed. Instructions require four-byte alignment. An invalid fetch target stops execution. `fence` has no observable effect with this memory model. `ecall` and `ebreak` are educational stops. There is no operating system or privileged trap handler.
- The HDL evaluator supports ANSI module ports, packed `logic [N:0]`, internal nets, continuous assignments, blocking assignments in `always_comb`, `if/else`, `case`, `casez`, ternaries, arithmetic, logic, shifts, slices, concatenation and sized literals. It uses two-state values, bounded settling and zero initialization. Use `?` or `z` as `casez` wildcards. It does not model four-state propagation, clocked HDL, delays or synthesis. Keep the supplied port names and widths.
- V1 models one single-cycle processor. Pipelines, caches, user-defined opcodes and the M, F, D, A and CSR extensions are future work.

## Code map

| Location | Responsibility |
| --- | --- |
| [ISA](src/isa) | Instruction specifications drive encoding, decoding, reference control generation and test vectors. Compose instruction groups with `registry`. |
| [Assembler](src/assembler) | Two-pass symbol resolution, source mapping, diagnostics and memory images. |
| [Engine](src/engine) | Pure TypeScript modules, width-checked wires, topological waves, state snapshots and explanations. Separate the read and commit sides of stateful components when adding pipeline registers. |
| [Memory](src/engine/memory.ts) | Instruction and data ports use `MemoryInterface`. Access results include data, latency and optional hit status. V1 assumes one-cycle memory. |
| [HDL](src/hdl) | `SVEvaluator` compiles source to bounded expression and statement evaluators. The testbench evaluates vectors independently. |
| [Challenges](src/challenges) | Programs, starter hardware, editable targets, documentation and vectors. |
| [UI](src/components) | React, Monaco, SVG and Tailwind CSS. [Zustand](src/store.ts) keeps the workspace and undo history separate from the engine. |

## Verify

[Explore the RV32I test suite](tests/rv32i) and the [expected final registers and memory](tests/rv32i/results.md) for all 64 assembly programs. The engine and browser tests also verify the signals in each of the nine waves.

```sh
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The Playwright suite serves the production build. Set `CHROMIUM_PATH` to a local Chromium executable to use an existing installation. Tests exercise assembly diagnostics, clock-edge state changes, undo, the sample program, both lab editors and incorrect custom wiring.

## References

[Haoziwan's Interactive RISC-V Simulator](https://github.com/Haoziwan/Interactive-RISC-V-Simulator) informed the editor, register inspection and memory viewer. This implementation uses its own directed netlist, fixed schematic and in-browser hardware exercises. See also the [RISC-V RV32I specification](https://docs.riscv.org/reference/isa/v20260120/unpriv/rv32.html).
