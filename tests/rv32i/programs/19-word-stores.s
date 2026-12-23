lui t0, 1
li t1, 0x89abcdef
addi t0, t0, 8
sw t1, -8(t0)
lw a0, -8(t0)
lbu a1, -7(t0)
lhu a2, -6(t0)
sw zero, -4(t0)
.data
.word 0, -1, 0x778899aa
