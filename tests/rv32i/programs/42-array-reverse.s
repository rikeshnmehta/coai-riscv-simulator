lui t0, 1
addi t1, t0, 16
loop: lw t2, 0(t0)
lw t3, 0(t1)
sw t3, 0(t0)
sw t2, 0(t1)
addi t0, t0, 4
addi t1, t1, -4
bltu t0, t1, loop
.data
.word 1, 2, 3, 4, 5
