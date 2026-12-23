"""Regenerate expected results with GNU binutils and Unicorn. No simulator imports."""
import json
import os
import random
import subprocess
import tempfile
from pathlib import Path

from unicorn import Uc, UC_ARCH_RISCV, UC_MODE_RISCV32, UC_HOOK_MEM_WRITE
from unicorn.riscv_const import UC_RISCV_REG_X0, UC_RISCV_REG_PC

ROOT = Path(__file__).parent
PREFIX = os.environ.get("CROSS_COMPILE", "riscv64-linux-gnu-")
MASK = 0xFFFFFFFF
DATA = 0x1000


def mixed(seed):
    """Each seed drives a different ordering and operand set, without RV32M."""
    rng = random.Random(seed)
    lines = ["lui s0, 1"]
    for reg in ("t0", "t1"):
        lines += [f"lui {reg}, {rng.randrange(1 << 20)}",
                  f"addi {reg}, {reg}, {rng.randrange(-2048, 2048)}"]
    lines.append(f"addi t2, zero, {[-1, 0, 1, 31, 32, 33, 63, 1024][seed % 8]}")
    operations = "add sub xor or and slt sltu sll srl sra addi andi ori xori slti sltiu slli srli srai".split()
    rng.shuffle(operations)
    for i, op in enumerate(operations):
        rd = f"x{10+i}"
        rs1 = rng.choice(["t0", "t1", f"x{9+i}" if i else "t0"])
        if op in ("slli", "srli", "srai"):
            arg = str(rng.randrange(32))
        elif op in ("sll", "sra", "srl"):
            arg = "t2"
        elif op in ("addi", "andi", "ori", "xori", "slti", "sltiu"):
            arg = str(rng.randrange(-2048, 2048))
        else:
            arg = "t0" if rs1 == "t1" else "t1"
        lines.append(f"{op} {rd}, {rs1}, {arg}")
    lines.extend(["sw t0, 0(s0)", "sw t1, 4(s0)", f"sb x12, {seed % 8}(s0)",
                  f"sh x17, {2*(seed % 4)}(s0)", "lw t3, 0(s0)", "lw t4, 4(s0)",
                  "xor t5, t3, t4", "sw t5, 8(s0)", "lb a0, 8(s0)", "lhu a1, 10(s0)"])
    return "\n".join(lines) + "\n"


def image(path, tmp):
    def tool(name, *args):
        subprocess.run([PREFIX + name, *args], check=True, cwd=tmp)
    (tmp / "layout.ld").write_text(
        "SECTIONS { . = 0; .text : { *(.text) } . = 0x1000; .data : { *(.data) } }")
    tool("as", "-march=rv32i", "-mabi=ilp32", "-mno-relax", "-o", "case.o", str(path.resolve()))
    tool("ld", "-m", "elf32lriscv", "--no-relax", "-T", "layout.ld", "case.o", "-o", "case.elf")

    def section(name):
        tool("objcopy", "-O", "binary", "-j", "." + name, "case.elf", name + ".bin")
        return (tmp / (name + ".bin")).read_bytes()
    return section("text"), section("data")


def reference(code, data):
    uc = Uc(UC_ARCH_RISCV, UC_MODE_RISCV32)
    uc.mem_map(0, 65536)
    uc.mem_write(0, code)
    if data:
        uc.mem_write(DATA, data)
    assert 0 < len(code) < DATA and len(code) % 4 == 0
    writes = []

    def observe_write(_uc, _access, addr, size, _value, _user):
        assert DATA <= addr < 65536
        writes.append((addr, size))
    uc.hook_add(UC_HOOK_MEM_WRITE, observe_write)

    def registers():
        return [uc.reg_read(UC_RISCV_REG_X0 + i) & MASK for i in range(32)]

    pc, regs, steps = 0, registers(), []
    assert regs == [0] * 32
    words = [int.from_bytes(code[i:i+4], "little") for i in range(0, len(code), 4)]
    halt = "Program complete"
    while pc != len(code):
        assert 0 <= pc < len(code) and pc % 4 == 0 and len(steps) < 512
        word = words[pc // 4]
        # The classroom system advances PC and stops without entering privileged code.
        # Check both encodings against GNU as, and specify this policy explicitly.
        if word in (0x73, 0x100073):
            steps.append({"pc": pc+4})
            halt = "ECALL" if word == 0x73 else "EBREAK"
            break
        writes.clear()
        uc.emu_start(pc, len(code), count=1)
        pc = uc.reg_read(UC_RISCV_REG_PC)
        after = registers()
        changes = [[i, val] for i, val in enumerate(after) if regs[i] != val]
        assert len(changes) <= 1 and after[0] == 0
        step = {"pc": pc}
        if changes:
            step["reg"] = changes[0]
        if writes:
            # Read the actual bytes back, including stores of zero.
            lo = min(a for a, _ in writes)
            hi = max(a+n for a, n in writes)
            step["write"] = [lo, uc.mem_read(lo, hi-lo).hex()]
        steps.append(step)
        regs = after
    return {"words": words, "data": data.hex(), "steps": steps, "halt": halt}


def summary(cases):
    """Render the final state from the recorded deltas, independent of the simulator."""
    lines = [
        "# Expected final state",
        "",
        "Each program starts with PC and all registers at zero. All values below are hexadecimal except cycle counts. Registers omitted from a row are zero. Data words include every initialized or written byte, grouped by aligned word address. All other bytes read as zero. Click a name to open the exact assembly source.",
        "",
        "| Program | Cycles | PC | Nonzero registers | Data address → word |",
        "| --- | ---: | --- | --- | --- |",
    ]
    for name, test in cases.items():
        registers = [0] * 32
        memory = dict(enumerate(bytes.fromhex(test["data"]), DATA))
        for step in test["steps"]:
            if "reg" in step:
                i, value = step["reg"]
                registers[i] = value
            if "write" in step:
                addr, raw = step["write"]
                memory.update(enumerate(bytes.fromhex(raw), addr))
        regs = [f"`x{i}={n:08X}`" for i, n in enumerate(registers) if n]
        words = []
        for base in sorted({a & ~3 for a in memory}):
            word = sum(memory.get(base+i, 0) << (8*i) for i in range(4))
            words.append(f"`{base:04X} → {word:08X}`")
        lines.append(
            f"| [{name}](programs/{name}.s) | {len(test['steps'])} | "
            f"`{test['steps'][-1]['pc']:04X}` | {' '.join(regs) or 'All zero'} "
            f"| {' '.join(words) or 'All zero'} |")
    return "\n".join(lines) + "\n"


if __name__ == "__main__":
    folder = ROOT / "programs"
    for i in range(16):
        (folder / f"{49+i}-mixed-{i:02}.s").write_text(mixed(i))
    with tempfile.TemporaryDirectory() as d:
        cases = {}
        for path in sorted(folder.glob("*.s")):
            try:
                cases[path.stem] = reference(*image(path, Path(d)))
            except Exception as exc:
                raise RuntimeError(path.name) from exc
    # Keep one program per line so an individual fixture change is easy to identify.
    rows = [json.dumps(key) + ": " + json.dumps(value, separators=(",", ":"))
            for key, value in cases.items()]
    (ROOT / "expected.json").write_text("{\n" + ",\n".join(rows) + "\n}\n")
    (ROOT / "results.md").write_text(summary(cases))
    print(len(cases), "programs,", sum(len(c["steps"]) for c in cases.values()), "instructions")
