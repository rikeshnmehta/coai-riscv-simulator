lui t0, 1
li a0, 34
sw a0, 0(t0)
li a7, 93
ecall
addi a0, zero, -1
sw zero, 0(t0)
