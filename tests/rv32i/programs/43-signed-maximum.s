lui t0, 1
lw a0, 0(t0)
li t1, 4
next: lw t2, 4(t0)
bge a0, t2, skip
mv a0, t2
skip: addi t0, t0, 4
addi t1, t1, -1
bne t1, zero, next
sw a0, 4(t0)
.data
.word -15, -4, -9, -1, -20
