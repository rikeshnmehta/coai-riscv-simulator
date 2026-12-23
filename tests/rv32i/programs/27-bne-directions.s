li t0, -7
li t1, 7
bne t0, t1, good
li a0, -1
good: bne t0, t0, end
addi a0, a0, 5
bne t1, t1, end
addi a0, a0, 7
end: nop
