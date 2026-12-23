li t0, 13
li t1, 11
again: andi t2, t1, 1
beq t2, zero, skip
add a0, a0, t0
skip: slli t0, t0, 1
srli t1, t1, 1
bne t1, zero, again
