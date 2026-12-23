addi x0, x0, -1
lui zero, 0xfffff
li t1, 77
mv zero, t1
add zero, t1, t1
lui t2, 1
sw t1, 0(t2)
lw zero, 0(t2)
sw zero, 4(t2)
nop
mv a0, zero
