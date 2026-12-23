li t0, 10
sum: add a0, a0, t0
addi t0, t0, -1
bne t0, zero, sum
lui t1, 1
sw a0, 0(t1)
