li t0, -7
li t1, -7
beq t0, t1, good
li a0, -1
good: beq t0, zero, end
addi a0, a0, 5
beq t1, t1, end
addi a0, a0, 7
end: nop
