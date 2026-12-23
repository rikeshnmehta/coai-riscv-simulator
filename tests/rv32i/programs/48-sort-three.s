lui s0, 1
li t0, 2
outer: mv t1, s0
mv t2, t0
inner: lw t3, 0(t1)
lw t4, 4(t1)
bge t4, t3, skip
sw t4, 0(t1)
sw t3, 4(t1)
skip: addi t1, t1, 4
addi t2, t2, -1
bne t2, zero, inner
addi t0, t0, -1
bne t0, zero, outer
.data
.word 7, -2, 4
