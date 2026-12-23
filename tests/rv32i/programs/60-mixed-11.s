lui s0, 1
lui t0, 948708
addi t0, t0, 1766
lui t1, 947561
addi t1, t1, -493
addi t2, zero, 31
xori x10, t0, -1531
sra x11, t0, t2
andi x12, t0, -490
addi x13, t0, -1802
ori x14, t1, 624
srli x15, t1, 12
or x16, x15, t1
sltu x17, t0, t1
add x18, x17, t1
srl x19, t1, t2
slti x20, t1, -2011
xor x21, x20, t1
and x22, t0, t1
sll x23, t1, t2
sub x24, x23, t1
srai x25, t1, 26
sltiu x26, x25, -1367
slli x27, x26, 16
slt x28, t1, t0
sw t0, 0(s0)
sw t1, 4(s0)
sb x12, 3(s0)
sh x17, 6(s0)
lw t3, 0(s0)
lw t4, 4(s0)
xor t5, t3, t4
sw t5, 8(s0)
lb a0, 8(s0)
lhu a1, 10(s0)
