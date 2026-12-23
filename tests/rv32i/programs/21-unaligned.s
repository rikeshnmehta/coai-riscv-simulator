lui s0, 1
li t0, 0x80fedcba
sw t0, 3(s0)
lw a0, 3(s0)
lh a1, 5(s0)
sh t0, 1(s0)
lw a2, 0(s0)
lw a3, 4(s0)
.data
.word 0x11223344, 0x55667788
