lui s0, 1
li t0, 5
loop: lw t1, 0(s0)
add a0, a0, t1
addi s0, s0, 4
addi t0, t0, -1
bne t0, zero, loop
sw a0, 0(s0)
.data
.word -9, 12, 0, 41, -17
