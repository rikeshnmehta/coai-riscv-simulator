li t0, 10
li a1, 1
next: add t1, a0, a1
mv a0, a1
mv a1, t1
addi t0, t0, -1
bne t0, zero, next
lui t2, 1
sw a0, 0(t2)
