# RV32I regression programs

[Open the assembly files](programs) · [Read the expected register and memory values](results.md) · [Run the simulator](https://rikeshnmehta.github.io/coai-riscv-simulator/)

The 64 programs execute 1,198 machine instructions over 10,782 micro-steps. They exercise all 39 base instructions named in the V1 prompt, all five required pseudo-instructions and `fence`. Coverage requires each mnemonic to execute. It also requires both outcomes of every conditional branch.

| Programs | Focus |
| --- | --- |
| 01–13 | Wraparound, signed and unsigned comparisons, shifts including counts ≥32, immediate boundaries, upper immediates, x0 and register aliases |
| 14–23 | Signed and unsigned loads, byte lanes, negative offsets, partial stores, unaligned data and fences |
| 24–25 | ECALL and EBREAK stop before subsequent instructions can write |
| 26–31 | Taken and untaken paths, including equality and operands with opposite signs |
| 32–37 | Link addresses, backward jumps, clearing bit 0, JALR with identical source and destination, returns and nested calls |
| 38–48 | Sum, Fibonacci, GCD, array operations, strings, population count, multiplication by shifts and addition, and sorting |
| 49–64 | Sixteen deterministic mixed programs with different immediates, register use and instruction order |

## Three independent checks

1. [reference.py](reference.py) uses GNU Binutils 2.44 to assemble and link the programs for RV32I. Unicorn 2.1.4 supplies the architectural reference, one machine instruction at a time. The fixture contains instruction words, initial data bytes, next PCs, changed registers and store bytes. ECALL and EBREAK use the classroom policy of advancing PC by four, leaving registers and memory alone and stopping. The suite checks their instruction words against GNU and their behavior against this policy. Privileged trap entry and operating system services are outside the model.
2. [expectations.ts](expectations.ts) models the 14 default modules with arithmetic and explicit control expectations. It has no imports from the simulator. [verification.test.ts](verification.test.ts) compares every resolved port, exact wave membership, PC, all 32 registers and the entire sparse data image at each step. It compares nine micro-steps with one instruction step, checks the immutable pre-state, and repeats the trace with a custom mux attached to the ALU.
3. [The browser test](../../e2e/rv32i.spec.ts) pastes the programs into Monaco, clicks the simulator controls and checks the rendered UI. It inspects 67 port displays per wave, including pending values, plus active modules, register highlights, PC and registers. The memory viewers are checked at initialization, on both sides of each store edge and at completion. The test exercises the default hardware.

These cases provide regression coverage. They do not establish correctness over every possible input, custom design or execution environment.

## Walk through a store

Open [program 17](programs/17-byte-stores.s). Step three instructions to prepare the address and data. The fourth machine instruction is `sb t1, 1(t0)` at PC `0x0000000C`. The first `li` expands into two instructions. The following values are hexadecimal except wave numbers.

| Wave | Modules | Expected observations |
| --- | --- | --- |
| 1 | PC | `pc=0000000C` |
| 2 | Instruction memory | `word=006280A3` |
| 3 | Decode, ImmGen | `opcode=23`, `funct3=0`, `rs1=5`, `rs2=6`, `imm=1` |
| 4 | Control unit, register file | `MemWrite=1`, `ALUSrc=1`, `RegWrite=0`, `rs1=00001000`, `rs2=7ABCDE80` |
| 5 | Mux A, Mux B, comparator | `a=00001000`, `b=1`, `match=0` |
| 6 | ALU | `result=00001001` |
| 7 | Data memory, next PC | Store data `7ABCDE80`, `nextPC=00000010`. The word at `1000` remains `DEADBEEF`. |
| 8 | Writeback | `value=00001001`, ignored with register writes disabled. Memory remains unchanged. |
| 9 | Clock edge | Byte `1001` becomes `80`, so the word becomes `DEAD80EF`. PC becomes `00000010`. All 32 registers retain their previous values. |

## Reproduce

Run from the repository root. The checked-in [fixtures](expected.json) mean everyday tests need no Python or cross compiler.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Set `RV32_SITE_URL=https://rikeshnmehta.github.io/coai-riscv-simulator/` when running `npm run test:e2e -- e2e/rv32i.spec.ts` to replay this suite against Pages. The test configuration also starts the local preview server, so build first.

Export the expected module inputs, outputs and architectural changes for each executed instruction with the command below. `waves` lists when each module resolves. At wave 9 apply `delta` to the previous architectural state. Register indices are numeric and `write` gives an address followed by byte pairs in increasing address order.

```sh
RV32_TRACE_FILE=/tmp/rv32-trace.json npm test -- tests/rv32i/verification.test.ts
```

To refresh the reference after an intentional assembly change, use Python 3.12, GNU `riscv64-linux-gnu-` binutils with RV32I support and the pinned emulator in a virtual environment. For another compatible toolchain set `CROSS_COMPILE` to its executable prefix. Regeneration rewrites the 16 seeded programs and both result files. Review the diff before accepting changes.

```sh
python -m pip install unicorn==2.1.4
python tests/rv32i/reference.py
npm test
```

The architectural baseline follows the [RV32I specification](https://docs.riscv.org/reference/isa/v20260120/unpriv/rv32.html) with the simulator’s documented educational stops and support for unaligned data.
