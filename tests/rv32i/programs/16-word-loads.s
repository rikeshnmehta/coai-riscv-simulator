lui t0, 1
addi t0, t0, 8
lw a0, -8(t0)
lw a1, -4(t0)
lw a2, 0(t0)
lw a3, 4(t0)
lw a4, 8(t0)
.data
.word 0x12345678, -1, 0x80000000, 0x7fffffff
