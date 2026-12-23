lui a0, 1
lw a0, 0(a0)
addi a0, a0, 1
lui t0, 1
sw a0, 0(t0)
lw a1, 0(t0)
add a1, a1, a1
sw a1, 4(t0)
.data
.word 0x7fffffff
