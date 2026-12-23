li t0, 0x8000013b
again: addi t1, t0, -1
and t0, t0, t1
addi a0, a0, 1
bne t0, zero, again
