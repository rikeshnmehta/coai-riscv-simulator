lui t0, 1
addi t1, t0, 8
loop: lbu t2, 0(t0)
sb t2, 0(t1)
addi t0, t0, 1
addi t1, t1, 1
bne t2, zero, loop
.data
.byte 1, 128, 255, 17, 0
