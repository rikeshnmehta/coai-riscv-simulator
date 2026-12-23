li t0, -1
li t1, 1
bgeu t0, t1, good
li a0, -1
good: bgeu t1, t0, end
addi a0, a0, 5
bgeu t1, t1, end
addi a0, a0, 7
end: nop
